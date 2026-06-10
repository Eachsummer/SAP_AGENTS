import type { AgentKey, SapActionResult, ToolRegistryEntry } from "@sap-agents/shared";

export type BusinessToolRegistry = {
  list(agentKey?: AgentKey): ToolRegistryEntry[];
  get(agentKey: AgentKey, toolName: string): ToolRegistryEntry | undefined;
};

export function createBusinessToolRegistry(
  tools: ToolRegistryEntry<Record<string, unknown>, SapActionResult>[]
): BusinessToolRegistry {
  return {
    list: (agentKey) => tools.filter((tool) => !agentKey || tool.agentKey === agentKey),
    get: (agentKey, toolName) => tools.find((tool) => tool.agentKey === agentKey && tool.name === toolName)
  };
}
