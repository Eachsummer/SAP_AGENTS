export type StoredAgentProcess = {
  id: string;
  agentKey: string;
  updatedAt: string;
};

export type AgentProcessStore = {
  save<Process extends StoredAgentProcess>(process: Process): Promise<Process>;
  list<Process extends StoredAgentProcess>(agentKey?: string): Promise<Process[]>;
  get<Process extends StoredAgentProcess>(agentKey: string, id: string): Promise<Process | undefined>;
};
