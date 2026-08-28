import { describe, expect, it } from "vitest";

import { seedPlatformCapabilities } from "./platform-capabilities-data";

describe("Platform capabilities frontend seed data", () => {
  it("shows platform governance capabilities without unsafe SAP or secret exposure", () => {
    const serialized = JSON.stringify(seedPlatformCapabilities);

    expect(seedPlatformCapabilities.agents[0]).toMatchObject({
      agentKey: "procure-flow",
      displayName: "SAP ProcureFlow Agent",
      status: "active"
    });
    expect(seedPlatformCapabilities.skills.map((skill) => skill.skillKey)).toContain("procure-flow.field-extraction");
    expect(seedPlatformCapabilities.memoryPolicies.map((policy) => policy.visibility)).toEqual(
      expect.arrayContaining(["llm_allowed", "redacted_required", "audit_only"])
    );
    expect(seedPlatformCapabilities.mcp.clientAdapterStatus).toBe("planned");
    expect(seedPlatformCapabilities.mcp.serverAdapterStatus).toBe("planned");
    expect(seedPlatformCapabilities.businessTools.map((tool) => tool.name)).toContain("post_goods_receipt");
    expect(serialized).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization|clientSecret/i);
  });
});
