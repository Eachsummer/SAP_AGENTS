import type { AgentKey } from "@sap-agents/shared";

export type McpBusinessToolInput = {
  agentKey: AgentKey;
  name: string;
  stage: string;
  riskLevel?: string;
  defaultExecution?: string;
  description?: string;
};

export type McpExposurePolicy = {
  exposeBusinessTools: boolean;
  exposeConfigSummary: boolean;
  exposeProcessQuery: boolean;
  exposeAuditQuery: boolean;
};

export type McpToolDescriptor = {
  name: string;
  agentKey?: AgentKey;
  description: string;
  source: "business_tool" | "platform_query";
  riskLevel?: string;
  stage?: string;
};

export type McpAdapter = {
  listTools(agentKey?: AgentKey): McpToolDescriptor[];
};

const rawSapSelectorPattern = /^(BAPI_|RFC_)|\/sap\/bc\/soap\/rfc/i;

function isSafeToolName(toolName: string): boolean {
  return !rawSapSelectorPattern.test(toolName);
}

function platformQueryTools(policy: McpExposurePolicy): McpToolDescriptor[] {
  const descriptors: McpToolDescriptor[] = [];

  if (policy.exposeConfigSummary) {
    descriptors.push({
      name: "platform_config_summary",
      description: "查询当前 SAP/LLM 配置摘要，不返回密码或 API Key 明文。",
      source: "platform_query"
    });
  }
  if (policy.exposeProcessQuery) {
    descriptors.push({
      name: "agent_process_query",
      description: "按流程编号查询 Agent 流程状态和下一步建议。",
      source: "platform_query"
    });
  }
  if (policy.exposeAuditQuery) {
    descriptors.push({
      name: "audit_event_query",
      description: "查询授权范围内的审计事件摘要。",
      source: "platform_query"
    });
  }

  return descriptors;
}

export function createMcpAdapter(options: {
  businessTools: McpBusinessToolInput[];
  policy: McpExposurePolicy;
}): McpAdapter {
  return {
    listTools: (agentKey) => {
      const businessToolDescriptors: McpToolDescriptor[] = options.policy.exposeBusinessTools
        ? options.businessTools
            .filter((tool) => (!agentKey || tool.agentKey === agentKey) && isSafeToolName(tool.name))
            .map((tool) => ({
              name: tool.name,
              agentKey: tool.agentKey,
              description: tool.description ?? `${tool.agentKey} business tool`,
              source: "business_tool",
              riskLevel: tool.riskLevel,
              stage: tool.stage
            }))
        : [];

      return [...businessToolDescriptors, ...platformQueryTools(options.policy)];
    }
  };
}
