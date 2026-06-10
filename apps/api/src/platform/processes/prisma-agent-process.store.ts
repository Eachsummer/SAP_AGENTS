import { PrismaClient } from "@prisma/client";
import type { AgentProcessStore, StoredAgentProcess } from "./agent-process.store.js";

type PrismaProcessClient = Pick<PrismaClient, "agentProcessSnapshot">;

export class PrismaAgentProcessStore implements AgentProcessStore {
  constructor(private readonly prisma: PrismaProcessClient = new PrismaClient()) {}

  async save<Process extends StoredAgentProcess>(process: Process): Promise<Process> {
    const createdAt = "createdAt" in process && typeof process.createdAt === "string" ? new Date(process.createdAt) : new Date();
    const requesterDomainAccount =
      "requester" in process &&
      typeof process.requester === "object" &&
      process.requester &&
      "domainAccount" in process.requester &&
      typeof process.requester.domainAccount === "string"
        ? process.requester.domainAccount
        : "unknown";

    await this.prisma.agentProcessSnapshot.upsert({
      where: {
        agentKey_id: {
          agentKey: process.agentKey,
          id: process.id
        }
      },
      create: {
        id: process.id,
        agentKey: process.agentKey,
        currentStage: this.stringField(process, "currentStage"),
        currentStatus: this.stringField(process, "currentStatus"),
        requesterDomainAccount,
        processJson: process,
        createdAt,
        updatedAt: new Date(process.updatedAt)
      },
      update: {
        currentStage: this.stringField(process, "currentStage"),
        currentStatus: this.stringField(process, "currentStatus"),
        requesterDomainAccount,
        processJson: process,
        updatedAt: new Date(process.updatedAt)
      }
    });

    return process;
  }

  async list<Process extends StoredAgentProcess>(agentKey?: string): Promise<Process[]> {
    const rows = await this.prisma.agentProcessSnapshot.findMany({
      where: agentKey ? { agentKey } : undefined,
      orderBy: { updatedAt: "desc" }
    });
    return rows.map((row) => row.processJson as Process);
  }

  async get<Process extends StoredAgentProcess>(agentKey: string, id: string): Promise<Process | undefined> {
    const row = await this.prisma.agentProcessSnapshot.findUnique({
      where: {
        agentKey_id: {
          agentKey,
          id
        }
      }
    });
    return row?.processJson as Process | undefined;
  }

  private stringField(process: StoredAgentProcess, field: string) {
    return field in process && typeof process[field as keyof StoredAgentProcess] === "string"
      ? String(process[field as keyof StoredAgentProcess])
      : "";
  }
}
