import "reflect-metadata";
import { describe, expect, it } from "vitest";

import { PlatformCapabilitiesController } from "../platform-capabilities.controller.js";
import { PlatformCapabilitiesService } from "../platform-capabilities.service.js";

describe("Platform capabilities API", () => {
  it("uses platform-capabilities as the admin governance route", () => {
    expect(Reflect.getMetadata("path", PlatformCapabilitiesController)).toBe("platform-capabilities");
  });

  it("returns Agent, Skill, Memory, MCP, and Business Tool summaries without unsafe selectors or secrets", () => {
    const service = new PlatformCapabilitiesService();
    const summary = service.getSummary();
    const serialized = JSON.stringify(summary);

    expect(summary.agents).toEqual([
      expect.objectContaining({
        agentKey: "procure-flow",
        displayName: "SAP ProcureFlow Agent",
        status: "active",
        stages: ["PR", "PO", "GR", "IV", "PAYMENT"]
      })
    ]);
    expect(summary.skills.map((skill) => skill.skillKey)).toEqual(
      expect.arrayContaining([
        "procure-flow.field-extraction",
        "procure-flow.sap-return-explanation",
        "procure-flow.human-checkpoint-guidance"
      ])
    );
    expect(summary.memoryPolicies.map((policy) => policy.visibility)).toEqual(
      expect.arrayContaining(["llm_allowed", "redacted_required", "audit_only"])
    );
    expect(summary.mcp.exposedTools.map((tool) => tool.name)).toContain("post_goods_receipt");
    expect(summary.businessTools.map((tool) => tool.name)).toContain("create_purchase_order");
    expect(serialized).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization|clientSecret/i);
  });
});
