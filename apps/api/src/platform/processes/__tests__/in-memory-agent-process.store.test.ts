import { describe, expect, it } from "vitest";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { InMemoryAgentProcessStore } from "../in-memory-agent-process.store.js";

function process(id: string, updatedAt: string): ProcureFlowProcess {
  return {
    id,
    agentKey: "procure-flow",
    agentDisplayName: "SAP ProcureFlow Agent",
    requester: { domainAccount: "corp\\demo.user" },
    userMessage: "mock",
    currentStage: "PR",
    currentStatus: "Done",
    overallStatus: "InProgress",
    revision: 0,
    stages: {},
    context: {},
    conversationMessages: [],
    auditLog: [],
    createdAt: updatedAt,
    updatedAt
  };
}

describe("InMemoryAgentProcessStore", () => {
  it("persists processes by agent key and lists newest first", async () => {
    const store = new InMemoryAgentProcessStore();
    await store.save(process("PF-DEMO-OLD", "2026-06-08T01:00:00.000Z"));
    await store.save(process("PF-DEMO-NEW", "2026-06-08T02:00:00.000Z"));

    await expect(store.get("procure-flow", "PF-DEMO-OLD")).resolves.toMatchObject({ id: "PF-DEMO-OLD" });
    await expect(store.list("procure-flow")).resolves.toMatchObject([{ id: "PF-DEMO-NEW" }, { id: "PF-DEMO-OLD" }]);
    await expect(store.get("inventory", "PF-DEMO-OLD")).resolves.toBeUndefined();
  });

  it("atomically compares the stored revision and increments only the winner", async () => {
    const store = new InMemoryAgentProcessStore();
    const initial = process("PF-CAS", "2026-06-08T01:00:00.000Z");
    await store.save(initial);

    const [first, second] = await Promise.all([
      store.compareAndSet("procure-flow", initial.id, 0, { ...initial, userMessage: "first" }),
      store.compareAndSet("procure-flow", initial.id, 0, { ...initial, userMessage: "second" })
    ]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(first?.revision ?? second?.revision).toBe(1);
    await expect(store.get<ProcureFlowProcess>("procure-flow", initial.id)).resolves.toMatchObject({ revision: 1 });
  });
});
