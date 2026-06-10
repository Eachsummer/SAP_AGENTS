import { describe, expect, it } from "vitest";

import { createMemoryManager } from "../memory-manager.js";

describe("Memory Manager", () => {
  it("retrieves only agent/process scoped memory that is allowed for LLM context", () => {
    const manager = createMemoryManager();

    manager.write({
      agentKey: "procure-flow",
      processId: "PF-DEMO-1",
      type: "conversation",
      visibility: "llm_allowed",
      content: { summary: "用户要采购 5 台笔记本电脑" }
    });
    manager.write({
      agentKey: "procure-flow",
      processId: "PF-DEMO-1",
      type: "audit",
      visibility: "audit_only",
      content: { action: "confirm_gr", actor: "corp\\demo.user" }
    });
    manager.write({
      agentKey: "inventory",
      processId: "INV-DEMO-1",
      type: "conversation",
      visibility: "llm_allowed",
      content: { summary: "库存调整" }
    });

    const context = manager.retrieveForLlm({
      agentKey: "procure-flow",
      processId: "PF-DEMO-1"
    });

    expect(context).toHaveLength(1);
    expect(context[0]?.content).toEqual({ summary: "用户要采购 5 台笔记本电脑" });
  });

  it("redacts secret-like fields before memory is returned to an LLM", () => {
    const manager = createMemoryManager();

    manager.write({
      agentKey: "procure-flow",
      processId: "PF-DEMO-2",
      type: "process",
      visibility: "llm_allowed",
      content: {
        sapSystem: "S/4HANA DEV 300",
        password: "dummy-password-value",
        apiKey: "dummy-api-key-value",
        nested: {
          authorizationHeader: "dummy-authorization-value",
          client: "300"
        }
      }
    });

    const [memory] = manager.retrieveForLlm({
      agentKey: "procure-flow",
      processId: "PF-DEMO-2"
    });

    expect(JSON.stringify(memory)).not.toContain("dummy-password-value");
    expect(JSON.stringify(memory)).not.toContain("dummy-authorization-value");
    expect(memory?.content).toEqual({
      sapSystem: "S/4HANA DEV 300",
      nested: {
        client: "300"
      }
    });
  });
});
