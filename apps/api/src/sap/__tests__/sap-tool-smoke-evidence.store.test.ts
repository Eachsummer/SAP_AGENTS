import { describe, expect, it } from "vitest";
import { createSapToolSmokeEvidenceStore } from "../sap-tool-smoke-evidence-store.provider.js";
import { InMemorySapToolSmokeEvidenceStore } from "../in-memory-sap-tool-smoke-evidence.store.js";
import { PrismaSapToolSmokeEvidenceStore } from "../prisma-sap-tool-smoke-evidence.store.js";
import type { SapToolSmokeEvidence } from "../sap-tool-smoke-evidence.store.js";

function evidence(evidenceId: string, createdAt: string): SapToolSmokeEvidence {
  return {
    evidenceId,
    agentKey: "procure-flow",
    toolName: "query_payment_status",
    actor: "corp\\sap.validator",
    inputSummary: {
      fields: { vendor: "100012" },
      redactedFieldCount: 0
    },
    stage: "PAYMENT",
    riskLevel: "low",
    defaultExecution: "auto",
    check: {
      ready: true,
      missingFields: [],
      warnings: [],
      requiresConfirmation: false,
      preview: {}
    },
    result: {
      success: true,
      businessObjectType: "PAYMENT",
      documentNumber: "PAY-PROP-2026-0001",
      messages: [
        {
          type: "S",
          id: "PF",
          number: "000",
          message: "Payment status simulated"
        }
      ],
      raw: { executionMode: "mock" }
    },
    execution: {
      mode: "mock",
      sapSystemKey: "s4-dev-300",
      sapClient: "300",
      executorReady: false,
      sapIntent: "read",
      commitRequired: false,
      realModeAllowed: true
    },
    durationMs: 12,
    createdAt
  };
}

describe("SAP Tool smoke evidence store", () => {
  it("keeps the latest smoke evidence first and supports lookup by evidence id", async () => {
    const store = new InMemorySapToolSmokeEvidenceStore(2);

    await store.save(evidence("SMOKE-001", "2026-06-20T01:00:00.000Z"));
    await store.save(evidence("SMOKE-002", "2026-06-20T02:00:00.000Z"));
    await store.save(evidence("SMOKE-003", "2026-06-20T03:00:00.000Z"));

    await expect(store.list()).resolves.toMatchObject([{ evidenceId: "SMOKE-003" }, { evidenceId: "SMOKE-002" }]);
    await expect(store.get("SMOKE-001")).resolves.toBeUndefined();
    await expect(store.get("SMOKE-003")).resolves.toMatchObject({ actor: "corp\\sap.validator" });
    await expect(store.checkHealth()).resolves.toMatchObject({
      driver: "memory",
      persistent: false,
      reachable: true,
      schemaReady: true,
      evidenceCount: 2
    });
  });

  it("uses memory store by default and Prisma when explicitly requested", () => {
    expect(createSapToolSmokeEvidenceStore({ driver: undefined })).toBeInstanceOf(InMemorySapToolSmokeEvidenceStore);
    expect(createSapToolSmokeEvidenceStore({ driver: "memory" })).toBeInstanceOf(InMemorySapToolSmokeEvidenceStore);
    expect(
      createSapToolSmokeEvidenceStore({
        driver: "prisma",
        databaseUrl: "postgresql://user:pass@localhost:5432/db"
      })
    ).toBeInstanceOf(PrismaSapToolSmokeEvidenceStore);
  });

  it("upserts Prisma smoke evidence rows and reads the JSON evidence back", async () => {
    const rows: Array<{ evidenceId: string; createdAt: Date; evidenceJson: SapToolSmokeEvidence }> = [];
    const prisma = {
      sapToolSmokeEvidence: {
        upsert: async ({
          create,
          update
        }: {
          create: (typeof rows)[number];
          update: Partial<(typeof rows)[number]>;
        }) => {
          const index = rows.findIndex((row) => row.evidenceId === create.evidenceId);
          if (index === -1) rows.push(create);
          else rows[index] = { ...rows[index], ...update };
        },
        findMany: async () => rows.slice().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
        findUnique: async ({ where }: { where: { evidenceId: string } }) => rows.find((row) => row.evidenceId === where.evidenceId) ?? null,
        count: async () => rows.length
      }
    };

    const store = new PrismaSapToolSmokeEvidenceStore(prisma as unknown as ConstructorParameters<typeof PrismaSapToolSmokeEvidenceStore>[0]);
    await store.save(evidence("SMOKE-PRISMA-001", "2026-06-20T01:00:00.000Z"));

    await expect(store.get("SMOKE-PRISMA-001")).resolves.toMatchObject({
      evidenceId: "SMOKE-PRISMA-001",
      toolName: "query_payment_status",
      execution: {
        sapSystemKey: "s4-dev-300",
        sapIntent: "read",
        commitRequired: false,
        realModeAllowed: true
      }
    });
    await expect(store.list()).resolves.toMatchObject([{ evidenceId: "SMOKE-PRISMA-001" }]);
    await expect(store.checkHealth()).resolves.toMatchObject({
      driver: "prisma",
      persistent: true,
      reachable: true,
      schemaReady: true,
      evidenceCount: 1
    });
  });
});
