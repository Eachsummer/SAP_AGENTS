import { describe, expect, it } from "vitest";

import { createMcpAdapter } from "../mcp-adapter.js";

describe("MCP Adapter", () => {
  it("exposes allowed Business Tools as MCP tool descriptors", () => {
    const adapter = createMcpAdapter({
      businessTools: [
        {
          agentKey: "procure-flow",
          name: "post_goods_receipt",
          stage: "GR",
          riskLevel: "high",
          defaultExecution: "confirm",
          description: "确认收货"
        }
      ],
      policy: {
        exposeBusinessTools: true,
        exposeConfigSummary: false,
        exposeProcessQuery: false,
        exposeAuditQuery: false
      }
    });

    expect(adapter.listTools("procure-flow")).toEqual([
      expect.objectContaining({
        name: "post_goods_receipt",
        agentKey: "procure-flow",
        source: "business_tool"
      })
    ]);
  });

  it("does not expose raw BAPI/RFC selectors through MCP", () => {
    const adapter = createMcpAdapter({
      businessTools: [
        {
          agentKey: "procure-flow",
          name: "BAPI_GOODSMVT_CREATE",
          stage: "GR",
          riskLevel: "high",
          defaultExecution: "confirm",
          description: "raw selector"
        },
        {
          agentKey: "procure-flow",
          name: "post_goods_receipt",
          stage: "GR",
          riskLevel: "high",
          defaultExecution: "confirm",
          description: "确认收货"
        }
      ],
      policy: {
        exposeBusinessTools: true,
        exposeConfigSummary: true,
        exposeProcessQuery: true,
        exposeAuditQuery: true
      }
    });

    const descriptors = adapter.listTools("procure-flow");
    const serialized = JSON.stringify(descriptors);

    expect(serialized).toContain("post_goods_receipt");
    expect(serialized).not.toMatch(/BAPI_GOODSMVT_CREATE|\/sap\/bc\/soap\/rfc|password|apiKey|token|Authorization/i);
    expect(descriptors.map((descriptor) => descriptor.name)).toContain("platform_config_summary");
  });
});
