import { describe, expect, it } from "vitest";
import { createAgentRegistry } from "../agent-registry.js";
import { procureFlowAgentDefinition } from "../../../procure-flow/procure-flow.definition.js";

describe("Agent registry", () => {
  it("registers and resolves ProcureFlow as the first SAP business agent", () => {
    const registry = createAgentRegistry([procureFlowAgentDefinition]);

    const agent = registry.get("procure-flow");

    expect(agent.agentKey).toBe("procure-flow");
    expect(agent.displayName).toBe("SAP ProcureFlow Agent");
    expect(agent.defaultStage).toBe("PR");
  });
});
