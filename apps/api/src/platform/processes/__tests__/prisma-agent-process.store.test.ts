import { describe, expect, it } from "vitest";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { PrismaAgentProcessStore } from "../prisma-agent-process.store.js";

function process(id: string, updatedAt: string): ProcureFlowProcess {
  return {
    id,
    agentKey: "procure-flow",
    agentDisplayName: "SAP ProcureFlow Agent",
    requester: { domainAccount: "corp\\buyer" },
    userMessage: "mock",
    currentStage: "GR",
    currentStatus: "WaitingUser",
    overallStatus: "NeedsConfirmation",
    revision: 0,
    stages: {},
    context: { mockMode: true },
    conversationMessages: [],
    auditLog: [],
    createdAt: "2026-06-08T01:00:00.000Z",
    updatedAt
  };
}

describe("PrismaAgentProcessStore", () => {
  it("upserts process snapshots and reads the JSON payload back", async () => {
    const rows: Array<{
      id: string;
      agentKey: string;
      revision: number;
      updatedAt: Date;
      processJson: ProcureFlowProcess;
      [key: string]: unknown;
    }> = [];
    const prisma = {
      agentProcessSnapshot: {
        upsert: async ({ create, update }: { create: (typeof rows)[number]; update: Partial<(typeof rows)[number]> }) => {
          const index = rows.findIndex((row) => row.agentKey === create.agentKey && row.id === create.id);
          if (index === -1) rows.push(create);
          else rows[index] = { ...rows[index], ...update };
        },
        findMany: async () => rows.slice().sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()),
        findUnique: async ({ where }: { where: { agentKey_id: { agentKey: string; id: string } } }) =>
          rows.find((row) => row.agentKey === where.agentKey_id.agentKey && row.id === where.agentKey_id.id) ?? null,
        updateMany: async ({
          where,
          data
        }: {
          where: { agentKey: string; id: string; revision: number };
          data: Partial<(typeof rows)[number]>;
        }) => {
          const index = rows.findIndex(
            (row) => row.agentKey === where.agentKey && row.id === where.id && row.revision === where.revision
          );
          if (index === -1) return { count: 0 };
          rows[index] = { ...rows[index], ...data };
          return { count: 1 };
        }
      }
    };

    const store = new PrismaAgentProcessStore(prisma as unknown as ConstructorParameters<typeof PrismaAgentProcessStore>[0]);
    await store.save(process("PF-DEMO-001", "2026-06-08T02:00:00.000Z"));

    await expect(store.get("procure-flow", "PF-DEMO-001")).resolves.toMatchObject({
      id: "PF-DEMO-001",
      currentStage: "GR",
      context: { mockMode: true }
    });
    await expect(store.list("procure-flow")).resolves.toMatchObject([{ id: "PF-DEMO-001" }]);

    const initial = (await store.get<ProcureFlowProcess>("procure-flow", "PF-DEMO-001"))!;
    const updated = await store.compareAndSet("procure-flow", initial.id, 0, {
      ...initial,
      userMessage: "claimed"
    });
    const stale = await store.compareAndSet("procure-flow", initial.id, 0, {
      ...initial,
      userMessage: "stale"
    });

    expect(updated).toMatchObject({ revision: 1, userMessage: "claimed" });
    expect(stale).toBeUndefined();
    expect(rows[0]).toMatchObject({
      revision: 1,
      processJson: { revision: 1, userMessage: "claimed" }
    });
  });
});
