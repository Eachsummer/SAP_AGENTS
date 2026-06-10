import { Injectable } from "@nestjs/common";
import type { AgentProcessStore, StoredAgentProcess } from "./agent-process.store.js";

@Injectable()
export class InMemoryAgentProcessStore implements AgentProcessStore {
  private readonly processes = new Map<string, StoredAgentProcess>();

  async save<Process extends StoredAgentProcess>(process: Process): Promise<Process> {
    this.processes.set(this.key(process.agentKey, process.id), process);
    return process;
  }

  async list<Process extends StoredAgentProcess>(agentKey?: string): Promise<Process[]> {
    return [...this.processes.values()]
      .filter((process) => !agentKey || process.agentKey === agentKey)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) as Process[];
  }

  async get<Process extends StoredAgentProcess>(agentKey: string, id: string): Promise<Process | undefined> {
    return this.processes.get(this.key(agentKey, id)) as Process | undefined;
  }

  private key(agentKey: string, id: string) {
    return `${agentKey}:${id}`;
  }
}
