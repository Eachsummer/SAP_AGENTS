import { Injectable } from "@nestjs/common";
import type { AgentProcessStore, StoredAgentProcess } from "./agent-process.store.js";
import { normalizeStoredProcessSnapshot } from "./procure-flow-process-snapshot.js";

@Injectable()
export class InMemoryAgentProcessStore implements AgentProcessStore {
  private readonly processes = new Map<string, StoredAgentProcess>();

  async save<Process extends StoredAgentProcess>(process: Process): Promise<Process> {
    this.processes.set(this.key(process.agentKey, process.id), process);
    return process;
  }

  async compareAndSet<Process extends StoredAgentProcess>(
    agentKey: string,
    id: string,
    expectedRevision: number,
    nextProcess: Process
  ): Promise<Process | undefined> {
    const key = this.key(agentKey, id);
    const rawStored = this.processes.get(key);
    const stored = rawStored ? normalizeStoredProcessSnapshot(rawStored) : undefined;
    if (!stored || stored.revision !== expectedRevision) return undefined;

    const committed = { ...nextProcess, revision: expectedRevision + 1 };
    this.processes.set(key, committed);
    return committed;
  }

  async list<Process extends StoredAgentProcess>(agentKey?: string): Promise<Process[]> {
    return [...this.processes.values()]
      .map((process) => normalizeStoredProcessSnapshot(process))
      .filter((process) => !agentKey || process.agentKey === agentKey)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) as Process[];
  }

  async get<Process extends StoredAgentProcess>(agentKey: string, id: string): Promise<Process | undefined> {
    const process = this.processes.get(this.key(agentKey, id));
    return process ? normalizeStoredProcessSnapshot(process) as Process : undefined;
  }

  private key(agentKey: string, id: string) {
    return `${agentKey}:${id}`;
  }
}
