import { describe, expect, it } from "vitest";
import { InMemoryAgentProcessStore } from "../../platform/processes/in-memory-agent-process.store.js";
import { ProcureFlowAgentService } from "../procure-flow.agent.js";
import { ProcureFlowService } from "../procure-flow.service.js";

describe("ProcureFlow persistence boundary", () => {
  it("saves and reads processes through the injected platform process store", async () => {
    const store = new InMemoryAgentProcessStore();
    const service = new ProcureFlowService(new ProcureFlowAgentService(), store);

    const created = await service.create("创建采购申请", "corp\\buyer");
    const stored = await store.get("procure-flow", created.id);

    expect(stored?.id).toBe(created.id);
    expect((await service.list()).map((process) => process.id)).toContain(created.id);
    expect((await service.get(created.id)).id).toBe(created.id);
  });
});
