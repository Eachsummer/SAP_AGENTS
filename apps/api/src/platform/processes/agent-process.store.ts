export type StoredAgentProcess = {
  id: string;
  agentKey: string;
  revision: number;
  updatedAt: string;
};

export type AgentProcessStore = {
  save<Process extends StoredAgentProcess>(process: Process): Promise<Process>;
  compareAndSet<Process extends StoredAgentProcess>(
    agentKey: string,
    id: string,
    expectedRevision: number,
    nextProcess: Process
  ): Promise<Process | undefined>;
  list<Process extends StoredAgentProcess>(agentKey?: string): Promise<Process[]>;
  get<Process extends StoredAgentProcess>(agentKey: string, id: string): Promise<Process | undefined>;
};
