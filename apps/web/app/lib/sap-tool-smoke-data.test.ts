import { describe, expect, it } from "vitest";
import { sapToolSmokeOptions } from "./sap-tool-smoke-data";

describe("SAP Tool smoke frontend options", () => {
  it("only exposes safe Business Tool smoke options to administrators", () => {
    const serialized = JSON.stringify(sapToolSmokeOptions);

    expect(sapToolSmokeOptions.map((option) => option.toolName)).toContain("query_payment_status");
    expect(sapToolSmokeOptions.map((option) => option.toolName)).toEqual(["query_payment_status", "simulate_goods_receipt"]);
    expect(sapToolSmokeOptions.map((option) => option.validationOrder)).toEqual([1, 2]);
    expect(sapToolSmokeOptions.map((option) => option.toolName)).not.toContain("post_goods_receipt");
    expect(sapToolSmokeOptions.every((option) => option.agentKey === "procure-flow")).toBe(true);
    expect(serialized).not.toContain('"riskLevel":"high"');
    expect(serialized).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });
});
