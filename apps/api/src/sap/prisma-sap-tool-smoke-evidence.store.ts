import { Prisma, PrismaClient } from "@prisma/client";
import type { SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";

type PrismaSmokeEvidenceClient = Pick<PrismaClient, "sapToolSmokeEvidence">;

export class PrismaSapToolSmokeEvidenceStore implements SapToolSmokeEvidenceStore {
  constructor(private readonly prisma: PrismaSmokeEvidenceClient = new PrismaClient()) {}

  async save(evidence: SapToolSmokeEvidence): Promise<SapToolSmokeEvidence> {
    await this.prisma.sapToolSmokeEvidence.upsert({
      where: {
        evidenceId: evidence.evidenceId
      },
      create: {
        evidenceId: evidence.evidenceId,
        agentKey: evidence.agentKey,
        toolName: evidence.toolName,
        actor: evidence.actor,
        sapSystemKey: evidence.execution.sapSystemKey,
        sapClient: evidence.execution.sapClient,
        success: evidence.result.success,
        evidenceJson: toPrismaJson(evidence),
        createdAt: new Date(evidence.createdAt)
      },
      update: {
        agentKey: evidence.agentKey,
        toolName: evidence.toolName,
        actor: evidence.actor,
        sapSystemKey: evidence.execution.sapSystemKey,
        sapClient: evidence.execution.sapClient,
        success: evidence.result.success,
        evidenceJson: toPrismaJson(evidence),
        createdAt: new Date(evidence.createdAt)
      }
    });

    return evidence;
  }

  async list(): Promise<SapToolSmokeEvidence[]> {
    const rows = await this.prisma.sapToolSmokeEvidence.findMany({
      orderBy: { createdAt: "desc" },
      take: 20
    });
    return rows.map((row) => row.evidenceJson as unknown as SapToolSmokeEvidence);
  }

  async get(evidenceId: string): Promise<SapToolSmokeEvidence | undefined> {
    const row = await this.prisma.sapToolSmokeEvidence.findUnique({
      where: { evidenceId }
    });
    return row?.evidenceJson as unknown as SapToolSmokeEvidence | undefined;
  }

  getInfo() {
    return {
      driver: "prisma" as const,
      persistent: true
    };
  }

  async checkHealth(): Promise<Awaited<ReturnType<SapToolSmokeEvidenceStore["checkHealth"]>>> {
    const evidenceCount = await this.prisma.sapToolSmokeEvidence.count();
    return {
      driver: "prisma",
      persistent: true,
      reachable: true,
      schemaReady: true,
      evidenceCount
    };
  }
}

function toPrismaJson(value: SapToolSmokeEvidence): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
