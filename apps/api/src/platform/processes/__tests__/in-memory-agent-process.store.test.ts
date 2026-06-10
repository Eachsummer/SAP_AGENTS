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
    stages: {},
    context: {},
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
});
