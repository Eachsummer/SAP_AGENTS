import { agentStatuses, type AgentDefinition, type ProcureFlowProcess } from "@sap-agents/shared";
import { advanceProcureFlowProcess, createInitialProcess } from "./procure-flow.state-machine.js";

export const procureFlowAgentDefinition: AgentDefinition<ProcureFlowProcess> = {
  agentKey: "procure-flow",
  displayName: "SAP ProcureFlow Agent",
  stages: ["PR", "PO", "GR", "IV", "PAYMENT"],
  defaultStage: "PR",
  statusModel: agentStatuses,
  createInitialProcess: (input) =>
    createInitialProcess({
      processId: input.processId,
      domainAccount: input.domainAccount,
      message: input.message,
      currentStage: input.currentStage as ProcureFlowProcess["currentStage"] | undefined
    }),
  advanceProcess: (process, event) => advanceProcureFlowProcess(process, event)
};
