import type { AgentDefinition, AgentKey } from "@sap-agents/shared";

export type AgentRegistry = {
  list(): AgentDefinition[];
  get(agentKey: AgentKey): AgentDefinition;
  maybeGet(agentKey: AgentKey): AgentDefinition | undefined;
};

export function createAgentRegistry(definitions: AgentDefinition[]): AgentRegistry {
  const agents = new Map(definitions.map((definition) => [definition.agentKey, definition]));

  return {
    list: () => [...agents.values()],
    get: (agentKey) => {
      const agent = agents.get(agentKey);
      if (!agent) throw new Error(`Unknown agent: ${agentKey}`);
      return agent;
    },
    maybeGet: (agentKey) => agents.get(agentKey)
  };
}
