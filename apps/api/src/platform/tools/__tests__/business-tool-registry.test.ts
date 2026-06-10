import { describe, expect, it } from "vitest";
import { createBusinessToolRegistry } from "../business-tool-registry.js";
import { sapBusinessTools } from "../../../sap/sap-tools.registry.js";

describe("Business tool registry", () => {
  it("resolves a tool by agent key and business tool name", () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const tool = registry.get("procure-flow", "create_purchase_requisition");

    expect(tool?.agentKey).toBe("procure-flow");
    expect(tool?.name).toBe("create_purchase_requisition");
  });
});
