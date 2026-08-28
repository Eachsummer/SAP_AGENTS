import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import {
  agentConversationMessageSchema,
  type AgentConversationMessage,
  type PendingProcessTask,
  type PlatformUser,
  type ProcureFlowProcess,
  type ProcureFlowStageName
} from "@sap-agents/shared";
import { ProcureFlowService } from "../../procure-flow/procure-flow.service.js";
import { procureFlowAgentDefinition } from "../../procure-flow/procure-flow.definition.js";
import { createAgentRegistry } from "../agent-runtime/agent-registry.js";
import { createAuditEvent, type AuditEvent } from "../audit/audit-event.js";
import { assertMockActor } from "../auth/mock-request-auth.js";
import { getMockPlatformConfigSummary } from "../config/platform-config.mock.js";

type CreateAgentProcessInput = {
  agentKey: string;
  message: string;
  requester?: {
    domainAccount?: string;
  };
  domainAccount?: string;
  initialStage?: string;
};

type UpdateStageInput = {
  fields: Record<string, unknown>;
  updatedBy?: string;
  expectedVersion: number;
};

type ConfirmProcessInput = {
  stage: ProcureFlowStageName;
  confirmedBy?: string;
  comment?: string;
  previewVersion: number;
  idempotencyKey: string;
};

type ConfirmationIdempotencyRecord = {
  key: string;
  fingerprint: string;
  action: "process.confirmed";
  stage: string;
  inputVersion: number;
  actor: string;
};

@Injectable()
export class AgentProcessesService {
  private readonly registry = createAgentRegistry([procureFlowAgentDefinition]);

  constructor(@Inject(ProcureFlowService) private readonly procureFlow: ProcureFlowService) {}

  async create(input: CreateAgentProcessInput, principal?: PlatformUser) {
    const agent = this.registry.maybeGet(input.agentKey);
    if (!agent) {
      throw new BadRequestException(`Unknown agentKey: ${input.agentKey}`);
    }

    const requestedAccount = input.requester?.domainAccount ?? input.domainAccount;
    if (principal) assertMockActor(requestedAccount, principal);
    const domainAccount = principal?.domainAccount ?? requestedAccount;

    return this.procureFlow.create(
      input.message,
      domainAccount,
      input.initialStage as Parameters<ProcureFlowService["create"]>[2],
      (process) =>
        this.withCreationContext(process, "process.created", process.requester.domainAccount, {
          messageLength: input.message.length,
          initialStage: input.initialStage,
          agentDisplayName: agent.displayName
        })
    );
  }

  async list(principal?: PlatformUser) {
    const processes = await this.procureFlow.list();
    if (!principal || principal.role === "admin") return processes;
    return processes.filter((process) => process.requester.domainAccount === principal.domainAccount);
  }

  async get(id: string, principal?: PlatformUser) {
    const process = await this.procureFlow.get(id);
    this.assertProcessAccess(process, principal, false);
    return process;
  }

  async updateStageInput(id: string, stage: string, input: UpdateStageInput, principal?: PlatformUser) {
    if (!principal && !input.updatedBy?.trim()) throw new BadRequestException("updatedBy is required");
    if (principal) assertMockActor(input.updatedBy, principal);
    if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 0) {
      throw new BadRequestException("expectedVersion must be a non-negative integer");
    }
    if (!input.fields || typeof input.fields !== "object" || Array.isArray(input.fields)) {
      throw new BadRequestException("fields must be an object");
    }

    const process = await this.procureFlow.get(id);
    this.assertProcessAccess(process, principal, true);
    const actor = principal?.domainAccount ?? input.updatedBy!;

    return this.procureFlow.editStage(id, input.fields, input.expectedVersion, (edited) => {
      const editedStage = edited.stages[edited.currentStage];
      return this.withAuditContext(edited, "stage.input.updated", actor, {
        stage: edited.currentStage,
        inputVersion: editedStage?.inputVersion,
        action: "draft.patch"
      });
    }, stage as ProcureFlowProcess["currentStage"]);
  }

  async check(id: string, input: { checkedBy?: string } = {}, principal?: PlatformUser) {
    if (principal) assertMockActor(input.checkedBy, principal);
    const process = await this.procureFlow.get(id);
    this.assertProcessAccess(process, principal, true);
    const actor = principal?.domainAccount ?? input.checkedBy ?? process.requester.domainAccount;
    return this.procureFlow.check(id, (checked) => {
      const stage = checked.stages[checked.currentStage];
      return this.withAuditContext(
        checked,
        "stage.checked",
        actor,
        {
          stage: checked.currentStage,
          inputVersion: stage?.inputVersion,
          action: "readiness.check"
        }
      );
    });
  }

  async listPendingTasks(assignee?: string, principal?: PlatformUser): Promise<PendingProcessTask[]> {
    if (!principal && !assignee?.trim()) throw new BadRequestException("assignee is required");
    if (principal?.role === "user" && assignee && assignee !== principal.domainAccount) {
      throw new ForbiddenException("Normal users may only list their own pending confirmations.");
    }
    const targetAssignee = principal?.role === "user" ? principal.domainAccount : assignee;
    const processes = await this.procureFlow.list();
    return processes.flatMap((process) => {
      const stage = process.stages[process.currentStage];
      if (
        process.overallStatus !== "NeedsConfirmation" ||
        (targetAssignee !== undefined && process.requester.domainAccount !== targetAssignee) ||
        stage?.status !== "WaitingUser" ||
        stage.confirmation?.status !== "pending"
      ) {
        return [];
      }

      return [{
        processId: process.id,
        agentKey: process.agentKey,
        title: `${stage.stage} 待确认`,
        stage: stage.stage,
        reason: stage.confirmation.requiredReason,
        assignee: process.requester.domainAccount,
        updatedAt: process.updatedAt
      }];
    });
  }

  async getConversation(id: string, principal?: PlatformUser) {
    return (await this.get(id, principal)).conversationMessages;
  }

  async appendMessage(id: string, input: AgentConversationMessage, principal?: PlatformUser) {
    const parsed = agentConversationMessageSchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException("Invalid conversation message");
    if (parsed.data.role !== "user") {
      throw new BadRequestException("External conversation messages must use role=user");
    }

    const initial = await this.procureFlow.get(id);
    this.assertProcessAccess(initial, principal, true);
    const actor = principal?.domainAccount ?? initial.requester.domainAccount;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const saved = await this.procureFlow.updateSnapshot(id, (process) => {
          if (process.currentStatus === "Running") {
            throw new ConflictException(
              `ProcureFlow process ${process.id} is executing; retry the message after execution completes`
            );
          }
          const existing = process.conversationMessages.find((message) => message.id === parsed.data.id);
          if (existing) {
            if (existing.role !== parsed.data.role || existing.text !== parsed.data.text) {
              throw new ConflictException(`Conversation message ${parsed.data.id} has different content`);
            }
            return process as ProcureFlowProcess;
          }
          return {
            ...process,
            conversationMessages: [...process.conversationMessages, parsed.data],
            updatedAt: new Date().toISOString(),
            context: this.withAuditContext(process, "conversation.message.appended", actor, {
              messageId: parsed.data.id,
              role: parsed.data.role,
              action: "conversation.append"
            })
          };
        }, "conversation append conflict");
        return saved.conversationMessages;
      } catch (error) {
        if (!(error instanceof ConflictException) || error.message.includes("different content")) throw error;
        if (attempt === 2) throw error;
      }
    }
    throw new ConflictException(`Conversation message ${parsed.data.id} could not be persisted`);
  }

  async confirm(id: string, input: ConfirmProcessInput, principal?: PlatformUser) {
    const process = await this.procureFlow.get(id);
    this.assertProcessAccess(process, principal, true);
    if (principal) assertMockActor(input.confirmedBy, principal);
    const actor = principal?.domainAccount ?? input.confirmedBy ?? process.requester.domainAccount;
    const previewVersion = input.previewVersion;
    if (!Number.isInteger(previewVersion) || (previewVersion ?? -1) < 0) {
      throw new BadRequestException("previewVersion must be a non-negative integer");
    }

    const fingerprint = confirmationFingerprint({
      processId: process.id,
      stage: input.stage,
      previewVersion,
      actor,
      comment: input.comment
    });
    const existing = getConfirmationIdempotencyRecords(process).find(
      (record) => record.key === input.idempotencyKey
    );
    if (existing) return this.resolveIdempotentConfirmation(process, existing, fingerprint, input.stage);

    if (process.currentStage !== input.stage) {
      throw new ConflictException(
        `ProcureFlow stage conflict: expected ${input.stage}, current ${process.currentStage}`
      );
    }
    const stage = process.stages[input.stage];

    if (!stage || stage.confirmation?.status !== "pending" || stage.status !== "WaitingUser") {
      throw new ConflictException(`ProcureFlow stage ${process.currentStage} has no pending confirmation`);
    }
    if (stage.confirmation.previewVersion !== previewVersion || stage.inputVersion !== previewVersion) {
      throw new ConflictException(`ProcureFlow stage ${process.currentStage} confirmation preview is stale`);
    }

    const record: ConfirmationIdempotencyRecord = {
      key: input.idempotencyKey,
      fingerprint,
      action: "process.confirmed",
      stage: input.stage,
      inputVersion: stage.inputVersion,
      actor
    };

    try {
      return await this.procureFlow.confirm(id, actor, (claimed) => ({
        ...this.withAuditContext(claimed, "process.confirmed", actor, {
          stage: claimed.currentStage,
          inputVersion: stage.inputVersion,
          action: "confirmation.execute",
          idempotencyKey: input.idempotencyKey
        }),
        confirmationIdempotency: [
          ...getConfirmationIdempotencyRecords(claimed),
          record
        ]
      }));
    } catch (error) {
      if (!(error instanceof ConflictException)) throw error;
      const current = await this.procureFlow.get(id);
      const racedRecord = getConfirmationIdempotencyRecords(current).find(
        (candidate) => candidate.key === input.idempotencyKey
      );
      if (racedRecord) return this.resolveIdempotentConfirmation(current, racedRecord, fingerprint, input.stage);
      throw error;
    }
  }

  async advance(id: string, principal?: PlatformUser) {
    const process = await this.procureFlow.get(id);
    this.assertProcessAccess(process, principal, true);
    const actor = principal?.domainAccount ?? process.requester.domainAccount;
    return this.procureFlow.advance(id, (advanced) =>
      this.withAuditContext(advanced, "process.advanced", actor, {
        stage: advanced.currentStage,
        status: advanced.currentStatus
      })
    );
  }

  private withCreationContext(
    process: ProcureFlowProcess,
    action: string,
    actor: string | undefined,
    metadata?: Record<string, unknown>
  ): ProcureFlowProcess["context"] {
    const context = this.withAuditContext(process, action, actor, metadata);
    const platformConfig = getMockPlatformConfigSummary();

    return {
      ...context,
      mockMode: platformConfig.mockMode,
      sapSystem: platformConfig.sapSystem,
      llmProvider: platformConfig.llmProvider
    };
  }

  private withAuditContext(
    process: Readonly<ProcureFlowProcess>,
    action: string,
    actor: string | undefined,
    metadata?: Record<string, unknown>
  ): ProcureFlowProcess["context"] {
    const existingAuditEvents = Array.isArray(process.context.auditEvents)
      ? (process.context.auditEvents as AuditEvent[])
      : [];
    const event = createAuditEvent({
      processId: process.id,
      agentKey: process.agentKey,
      action,
      actor,
      metadata: {
        stage: process.currentStage,
        status: process.currentStatus,
        ...metadata
      }
    });
    return {
      ...process.context,
      auditEvents: [...existingAuditEvents, event]
    };
  }

  private resolveIdempotentConfirmation(
    process: ProcureFlowProcess,
    record: ConfirmationIdempotencyRecord,
    fingerprint: string,
    stage: ProcureFlowStageName
  ) {
    if (record.stage !== stage || record.fingerprint !== fingerprint) {
      throw new ConflictException(`Idempotency key ${record.key} was already used for different input`);
    }
    return process;
  }

  private assertProcessAccess(
    process: ProcureFlowProcess,
    principal: PlatformUser | undefined,
    write: boolean
  ) {
    if (!principal) return;
    if (!write && principal.role === "admin") return;
    if (process.requester.domainAccount !== principal.domainAccount) {
      throw new ForbiddenException(
        write
          ? "Only the process owner may mutate or confirm this process."
          : "Normal users may only read their own processes."
      );
    }
  }
}

function getConfirmationIdempotencyRecords(
  process: Readonly<ProcureFlowProcess>
): ConfirmationIdempotencyRecord[] {
  if (!Array.isArray(process.context.confirmationIdempotency)) return [];
  return process.context.confirmationIdempotency.filter(isConfirmationIdempotencyRecord);
}

function isConfirmationIdempotencyRecord(value: unknown): value is ConfirmationIdempotencyRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<ConfirmationIdempotencyRecord>;
  return typeof record.key === "string" &&
    typeof record.fingerprint === "string" &&
    record.action === "process.confirmed" &&
    typeof record.stage === "string" &&
    typeof record.inputVersion === "number" &&
    typeof record.actor === "string";
}

function confirmationFingerprint(input: Record<string, unknown>) {
  const serialized = JSON.stringify(input, Object.keys(input).sort());
  let hash = 2166136261;
  for (let index = 0; index < serialized.length; index += 1) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
