import type { AgentStageName, HumanConfirmationPolicy } from "@sap-agents/shared";

export const defaultHumanConfirmationPolicy: HumanConfirmationPolicy = {
  agentKey: "*",
  highRiskStages: [],
  defaultRequired: (_stage: AgentStageName) => false
};
