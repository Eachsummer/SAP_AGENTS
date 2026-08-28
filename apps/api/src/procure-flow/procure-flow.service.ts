import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import type { AgentProcessStore } from "../platform/processes/agent-process.store.js";
import { AGENT_PROCESS_STORE } from "../platform/processes/agent-process-store.provider.js";
import { ProcureFlowAgentService, ProcureFlowPreExecutionError } from "./procure-flow.agent.js";
import {
  advanceProcureFlowProcess,
  checkProcureFlowStage,
  createNextProcureFlowStage,
  editProcureFlowStage,
  requireCurrentStage
} from "./procure-flow.state-machine.js";

export type ProcureFlowContextDecorator = (
  process: Readonly<ProcureFlowProcess>
) => ProcureFlowProcess["context"];

@Injectable()
export class ProcureFlowService {
  constructor(
    @Inject(ProcureFlowAgentService) private readonly agent: ProcureFlowAgentService,
    @Inject(AGENT_PROCESS_STORE) private readonly processStore: AgentProcessStore
  ) {}

  async create(
    message: string,
    domainAccount = "corp\\demo.user",
    currentStage?: ProcureFlowProcess["currentStage"],
    decorateContext?: ProcureFlowContextDecorator
  ) {
    const draft = await this.agent.startWithGraph({ domainAccount, message, currentStage });
    const process = applyContextDecorator(draft, decorateContext);
    return this.processStore.save(process);
  }

  list() {
    return this.processStore.list<ProcureFlowProcess>("procure-flow");
  }

  async get(id: string) {
    const process = await this.processStore.get<ProcureFlowProcess>("procure-flow", id);
    if (!process) throw new NotFoundException(`ProcureFlow process ${id} not found`);
    return process;
  }

  async editStage(
    id: string,
    patch: Record<string, unknown>,
    expectedVersion: number,
    decorateContext?: ProcureFlowContextDecorator,
    expectedStage?: ProcureFlowProcess["currentStage"]
  ) {
    const process = await this.get(id);
    if (expectedStage && process.currentStage !== expectedStage) {
      throw new ConflictException(
        `ProcureFlow stage conflict: expected ${expectedStage}, current ${process.currentStage}`
      );
    }
    const current = requireCurrentStage(process);
    if (current.inputVersion !== expectedVersion) {
      throw new BadRequestException(
        `ProcureFlow stage version conflict: expected ${expectedVersion}, current ${current.inputVersion}`
      );
    }

    const edited = editProcureFlowStage(process, patch);
    return this.compareAndSet(
      process,
      applyContextDecorator(edited, decorateContext),
      "stage edit conflict"
    );
  }

  async check(id: string, decorateContext?: ProcureFlowContextDecorator) {
    const process = await this.get(id);
    const checked = checkProcureFlowStage(process);
    if (checked === process) return process;

    const claimed = await this.compareAndSet(
      process,
      applyContextDecorator(checked, decorateContext),
      "stage check conflict"
    );
    if (claimed.currentStatus !== "Running") return claimed;
    return this.executeClaimedStage(claimed);
  }

  async confirm(
    id: string,
    confirmedBy = "corp\\demo.user",
    decorateContext?: ProcureFlowContextDecorator
  ) {
    const process = await this.get(id);
    requirePendingCurrentConfirmation(process);
    const running = advanceProcureFlowProcess(process, { type: "USER_CONFIRMED", confirmedBy });
    const claimed = await this.compareAndSet(
      process,
      applyContextDecorator(running, decorateContext),
      "stage confirmation conflict"
    );
    return this.executeClaimedStage(claimed);
  }

  async advance(id: string, decorateContext?: ProcureFlowContextDecorator) {
    const process = await this.get(id);
    const next = createNextProcureFlowStage(process);
    if (next === process) return process;
    return this.compareAndSet(
      process,
      applyContextDecorator(next, decorateContext),
      "stage advance conflict"
    );
  }

  async updateSnapshot(
    id: string,
    update: (process: Readonly<ProcureFlowProcess>) => ProcureFlowProcess,
    reason = "snapshot update conflict"
  ) {
    const process = await this.get(id);
    const next = update(process);
    if (next === process) return process;
    return this.compareAndSet(process, next, reason);
  }

  private async executeClaimedStage(claimed: ProcureFlowProcess) {
    let result: ProcureFlowProcess;
    try {
      result = await this.agent.runSelectedTool(claimed);
    } catch (error) {
      if (!(error instanceof ProcureFlowPreExecutionError)) throw error;

      const failed = advanceProcureFlowProcess(claimed, {
        type: "SAP_RESULT",
        success: false,
        result: {
          success: false,
          businessObjectType: claimed.currentStage === "IV" ? "INVOICE" : claimed.currentStage,
          messages: [{ type: "E", message: `执行前校验失败：${error.message}` }],
          raw: { preExecutionFailure: true }
        }
      });
      await this.persistExecutionOutcome(claimed, failed, "pre-execution failure persistence conflict");
      throw error;
    }
    if (result === claimed) {
      throw new ConflictException(`ProcureFlow stage ${claimed.currentStage} did not produce a Tool result`);
    }
    return this.persistExecutionOutcome(claimed, result, "Tool result persistence conflict");
  }

  private async persistExecutionOutcome(
    claimed: ProcureFlowProcess,
    outcome: ProcureFlowProcess,
    reason: string
  ): Promise<ProcureFlowProcess> {
    const stageName = claimed.currentStage;
    const claimedStage = claimed.stages[stageName];
    const outcomeStage = outcome.stages[stageName];
    if (!claimedStage?.executionKey || !outcomeStage?.sapResult) {
      throw new ConflictException(`ProcureFlow process ${claimed.id} has no deterministic Tool outcome`);
    }

    let current = claimed;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const currentStage = current.stages[stageName];
      if (
        current.currentStage === stageName &&
        current.currentStatus === outcome.currentStatus &&
        currentStage?.executionKey === claimedStage.executionKey &&
        currentStage.sapResult
      ) {
        return current;
      }
      if (
        current.currentStage !== stageName ||
        current.currentStatus !== "Running" ||
        currentStage?.status !== "Running" ||
        currentStage.executionKey !== claimedStage.executionKey
      ) {
        throw new ConflictException(
          `ProcureFlow process ${claimed.id} execution state changed before Tool result persistence`
        );
      }

      const merged = mergeExecutionOutcome(current, outcome, stageName);
      const saved = await this.processStore.compareAndSet(
        current.agentKey,
        current.id,
        current.revision,
        merged
      );
      if (saved) return saved;
      current = await this.get(claimed.id);
    }

    throw new ConflictException(`ProcureFlow process ${claimed.id} ${reason}`);
  }

  private async compareAndSet(
    current: ProcureFlowProcess,
    next: ProcureFlowProcess,
    reason: string
  ): Promise<ProcureFlowProcess> {
    const saved = await this.processStore.compareAndSet(current.agentKey, current.id, current.revision, next);
    if (!saved) throw new ConflictException(`ProcureFlow process ${current.id} ${reason}`);
    return saved;
  }
}

function mergeExecutionOutcome(
  current: ProcureFlowProcess,
  outcome: ProcureFlowProcess,
  stageName: ProcureFlowProcess["currentStage"]
): ProcureFlowProcess {
  const outcomeStage = outcome.stages[stageName];
  if (!outcomeStage) throw new ConflictException(`Missing ${stageName} Tool outcome`);

  const merged: ProcureFlowProcess = {
    ...current,
    currentStatus: outcome.currentStatus,
    overallStatus: outcome.overallStatus,
    stages: {
      ...current.stages,
      [stageName]: outcomeStage
    },
    auditLog: [...new Set([...current.auditLog, ...outcome.auditLog])],
    updatedAt: outcome.updatedAt
  };
  if (outcome.pendingConfirmation) merged.pendingConfirmation = outcome.pendingConfirmation;
  else delete merged.pendingConfirmation;
  return merged;
}

function applyContextDecorator(
  process: ProcureFlowProcess,
  decorateContext?: ProcureFlowContextDecorator
): ProcureFlowProcess {
  if (!decorateContext) return process;
  return { ...process, context: decorateContext(process) };
}

function requirePendingCurrentConfirmation(process: ProcureFlowProcess) {
  const stage = process.stages[process.currentStage];
  if (!stage) {
    throw new ConflictException(`ProcureFlow process ${process.id} has no current ${process.currentStage} stage`);
  }
  if (stage.status !== "WaitingUser") {
    throw new ConflictException(`ProcureFlow stage ${process.currentStage} is not waiting for confirmation`);
  }
  if (stage.confirmation?.status !== "pending") {
    throw new ConflictException(`ProcureFlow stage ${process.currentStage} has no pending confirmation`);
  }
  if (stage.confirmation.previewVersion !== stage.inputVersion) {
    throw new ConflictException(`ProcureFlow stage ${process.currentStage} confirmation preview is stale`);
  }

  return stage;
}
