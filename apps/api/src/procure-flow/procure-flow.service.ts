import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import type { AgentProcessStore } from "../platform/processes/agent-process.store.js";
import { AGENT_PROCESS_STORE } from "../platform/processes/agent-process-store.provider.js";
import { ProcureFlowAgentService } from "./procure-flow.agent.js";
import { advanceProcureFlowProcess, createNextProcureFlowStage } from "./procure-flow.state-machine.js";

@Injectable()
export class ProcureFlowService {
  constructor(
    @Inject(ProcureFlowAgentService) private readonly agent: ProcureFlowAgentService,
    @Inject(AGENT_PROCESS_STORE) private readonly processStore: AgentProcessStore
  ) {}

  async create(message: string, domainAccount = "corp\\demo.user", currentStage?: ProcureFlowProcess["currentStage"]) {
    let process = await this.agent.startWithGraph({ domainAccount, message, currentStage });
    if (process.currentStatus === "Running") {
      process = await this.agent.runSelectedTool(process);
    }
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

  save(process: ProcureFlowProcess) {
    return this.processStore.save(process);
  }

  async confirm(id: string, confirmedBy = "corp\\demo.user") {
    const process = await this.get(id);
    let next = advanceProcureFlowProcess(process, { type: "USER_CONFIRMED", confirmedBy });
    next = await this.agent.runSelectedTool(next);
    return this.processStore.save(next);
  }

  async advance(id: string) {
    const process = await this.get(id);
    let next = createNextProcureFlowStage(process);
    if (next.currentStatus === "Running") {
      next = await this.agent.runSelectedTool(next);
    }
    return this.processStore.save(next);
  }
}
