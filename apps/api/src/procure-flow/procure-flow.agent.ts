import { Injectable } from "@nestjs/common";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { advanceProcureFlowProcess, createInitialProcess } from "./procure-flow.state-machine.js";
import { ProcureFlowAgentGraph } from "./procure-flow.graph.js";
import { getSapBusinessTool } from "../sap/sap-tools.registry.js";

type StartInput = {
  domainAccount: string;
  message: string;
  currentStage?: ProcureFlowProcess["currentStage"];
};

@Injectable()
export class ProcureFlowAgentService {
  private readonly graph = new ProcureFlowAgentGraph();

  start(input: StartInput): ProcureFlowProcess {
    const process = createInitialProcess({
      processId: createProcureFlowProcessId(),
      domainAccount: input.domainAccount,
      message: input.message,
      currentStage: input.currentStage
    });
    return advanceProcureFlowProcess(process, { type: "USER_MESSAGE", message: input.message });
  }

  async startWithGraph(input: StartInput): Promise<ProcureFlowProcess> {
    const process = createInitialProcess({
      processId: createProcureFlowProcessId(),
      domainAccount: input.domainAccount,
      message: input.message,
      currentStage: input.currentStage
    });
    return this.graph.invoke(process, { type: "USER_MESSAGE", message: input.message });
  }

  async runSelectedTool(process: ProcureFlowProcess): Promise<ProcureFlowProcess> {
    const stage = process.stages[process.currentStage];
    if (!stage?.selectedTool) return process;
    const tool = getSapBusinessTool(stage.selectedTool);
    if (!tool) return process;

    const result = await tool.execute(stage.input, {
      processId: process.id,
      domainAccount: process.requester.domainAccount,
      sapSystemId: "DEV",
      sapClient: "800"
    });

    return advanceProcureFlowProcess(process, {
      type: "SAP_RESULT",
      success: result.success,
      documentNumber: result.documentNumber
    });
  }
}

function createProcureFlowProcessId() {
  return `PF-DEMO-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
