import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { ProcureFlowService } from "../../procure-flow/procure-flow.service.js";
import { procureFlowAgentDefinition } from "../../procure-flow/procure-flow.definition.js";
import { createAgentRegistry } from "../agent-runtime/agent-registry.js";
import { createAuditEvent, type AuditEvent } from "../audit/audit-event.js";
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

@Injectable()
export class AgentProcessesService {
  private readonly registry = createAgentRegistry([procureFlowAgentDefinition]);

  constructor(@Inject(ProcureFlowService) private readonly procureFlow: ProcureFlowService) {}

  async create(input: CreateAgentProcessInput) {
    const agent = this.registry.maybeGet(input.agentKey);
    if (!agent) {
      throw new BadRequestException(`Unknown agentKey: ${input.agentKey}`);
    }

    const process = await this.procureFlow.create(
      input.message,
      input.requester?.domainAccount ?? input.domainAccount,
      input.initialStage as Parameters<ProcureFlowService["create"]>[2]
    );

    const enriched = this.withPlatformContext(process, "process.created", process.requester.domainAccount, {
      message: input.message,
      initialStage: input.initialStage,
      agentDisplayName: agent.displayName
    });
    return this.procureFlow.save(enriched);
  }

  list() {
    return this.procureFlow.list();
  }

  get(id: string) {
    return this.procureFlow.get(id);
  }

  confirm(id: string, input: { confirmedBy?: string; comment?: string }) {
    return this.procureFlow.confirm(id, input.confirmedBy).then((process) => {
      const enriched = this.withPlatformContext(process, "process.confirmed", input.confirmedBy ?? process.requester.domainAccount, {
        comment: input.comment,
        stage: process.currentStage,
        status: process.currentStatus
      });
      return this.procureFlow.save(enriched);
    });
  }

  advance(id: string) {
    const process = this.procureFlow.advance(id);
    return process.then((next) => {
      const enriched = this.withPlatformContext(next, "process.advanced", next.requester.domainAccount, {
        stage: next.currentStage,
        status: next.currentStatus
      });
      return this.procureFlow.save(enriched);
    });
  }

  private withPlatformContext(
    process: ProcureFlowProcess,
    action: string,
    actor: string | undefined,
    metadata?: Record<string, unknown>
  ): ProcureFlowProcess {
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
    const platformConfig = getMockPlatformConfigSummary();

    return {
      ...process,
      context: {
        ...process.context,
        mockMode: platformConfig.mockMode,
        sapSystem: platformConfig.sapSystem,
        llmProvider: platformConfig.llmProvider,
        auditEvents: [...existingAuditEvents, event]
      }
    };
  }
}
