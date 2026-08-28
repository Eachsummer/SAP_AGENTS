import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { SapToolIoTestController } from "../sap-tool-io-test.controller.js";
import { SapToolIoTestService } from "../sap-tool-io-test.service.js";

function createController() {
  const config = new PlatformConfigService();
  return { controller: new SapToolIoTestController(new SapToolIoTestService(config)), config };
}

describe("SAP Business Tool IO test API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses sap-tool-io-test as an administrator-only route", () => {
    const { controller } = createController();

    expect(Reflect.getMetadata("path", SapToolIoTestController)).toBe("sap-tool-io-test");
    expect(() => controller.listOptions("user")).toThrow(ForbiddenException);
  });

  it("lists every ProcureFlow SAP Business Tool with safe sample input", () => {
    const { controller } = createController();

    const options = controller.listOptions("admin");

    expect(options.map((option) => option.toolName)).toEqual([
      "create_purchase_requisition",
      "create_purchase_order",
      "simulate_goods_receipt",
      "post_goods_receipt",
      "verify_invoice",
      "create_payment_proposal",
      "query_payment_status"
    ]);
    expect(options.every((option) => option.sampleInput && Object.keys(option.sampleInput).length > 0)).toBe(true);
    expect(options.find((option) => option.toolName === "create_purchase_order")?.sampleInput).toMatchObject({
      deliveryDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
    });
    expect(options.find((option) => option.toolName === "verify_invoice")?.sampleInput).toMatchObject({
      purchaseOrderItem: "00010",
      quantity: 5,
      unit: "EA"
    });
    expect(JSON.stringify(options)).not.toMatch(/BAPI_|RFC_|Z_AGENT_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("runs every Business Tool sample as mock IO without real SAP calls", async () => {
    const { controller, config } = createController();
    const fetchImpl = vi.fn().mockResolvedValue(new Response("<ok />"));
    vi.stubGlobal("fetch", fetchImpl);
    config.updateSapSystem("s4-dev-300", {
      baseUrl: "https://sap-dev.internal.example",
      client: "301",
      credentialRef: "secret:sap-s4-dev-301",
      useMockTools: false,
      writeEnabled: true,
      paymentExecutionEnabled: false
    });
    config.activateSapSystem("s4-dev-300");

    const options = controller.listOptions("admin");
    const results = await Promise.all(
      options.map((option) =>
        controller.run("admin", "corp\\tool.tester", {
          agentKey: option.agentKey,
          toolName: option.toolName,
          input: option.sampleInput
        })
      )
    );

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(results).toHaveLength(7);
    expect(results.every((result) => result.check.ready && result.executed && result.result?.success)).toBe(true);
    expect(results.map((result) => result.execution.mode)).toEqual(Array(7).fill("mock-io-test"));
    expect(JSON.stringify(results)).not.toMatch(/BAPI_|RFC_|Z_AGENT_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("returns check output without execution when required input is missing", async () => {
    const { controller } = createController();

    const result = await controller.run("admin", "corp\\tool.tester", {
      agentKey: "procure-flow",
      toolName: "create_purchase_order",
      input: {
        vendor: "100012"
      }
    });

    expect(result.executed).toBe(false);
    expect(result.check.ready).toBe(false);
    expect(result.check.missingFields).toEqual(["material", "quantity", "plant", "deliveryDate"]);
    expect(result.result).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });
});
