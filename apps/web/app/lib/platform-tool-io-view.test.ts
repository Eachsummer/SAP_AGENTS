import { describe, expect, it } from "vitest";
import { seedPlatformCapabilities } from "./platform-capabilities-data";
import { buildToolIoCards, formatToolInput, parseToolInput } from "./platform-tool-io-view";
import type { SapToolIoTestOption, SapToolIoTestResult } from "./platform-api";

const options: SapToolIoTestOption[] = seedPlatformCapabilities.businessTools.map((tool) => ({
  agentKey: "procure-flow",
  toolName: tool.name,
  label: tool.name,
  stage: tool.stage,
  riskLevel: tool.riskLevel,
  defaultExecution: tool.defaultExecution,
  intent: tool.name === "query_payment_status" || tool.name === "simulate_goods_receipt" ? "read" : "write",
  commitRequired: tool.name === "post_goods_receipt",
  requiresHumanConfirmation: tool.requiresConfirmationByDefault,
  sampleInput: { material: "HT-1000", quantity: 5 }
}));

describe("Platform Tool IO view model", () => {
  it("formats sample input as readable JSON and parses an edited object", () => {
    const formatted = formatToolInput({ material: "HT-1000", quantity: 5 });

    expect(formatted).toBe('{\n  "material": "HT-1000",\n  "quantity": 5\n}');
    expect(parseToolInput('{"material":"HT-2000","quantity":3}')).toEqual({
      ok: true,
      value: { material: "HT-2000", quantity: 3 }
    });
  });

  it("rejects invalid or non-object Tool input", () => {
    expect(parseToolInput("not-json")).toMatchObject({ ok: false, error: "请输入有效的 JSON 对象。" });
    expect(parseToolInput("[]")).toMatchObject({ ok: false, error: "Tool 参数必须是 JSON 对象。" });
    expect(parseToolInput("null")).toMatchObject({ ok: false, error: "Tool 参数必须是 JSON 对象。" });
  });

  it("removes sensitive and unsafe fields from user Tool input", () => {
    expect(
      parseToolInput(
        JSON.stringify({
          vendor: "100012",
          password: "hidden",
          nested: { apiKey: "hidden", material: "HT-1000" },
          selector: "BAPI_PO_CREATE1"
        })
      )
    ).toEqual({
      ok: true,
      value: {
        vendor: "100012",
        nested: { material: "HT-1000" }
      },
      removedFieldCount: 3
    });
  });

  it("creates a testable card for every Business Tool", () => {
    const cards = buildToolIoCards({
      tools: seedPlatformCapabilities.businessTools,
      options,
      results: {},
      testingToolName: null
    });

    expect(cards).toHaveLength(7);
    expect(cards.every((card) => card.canTest)).toBe(true);
    expect(cards.map((card) => card.buttonLabel)).toEqual(Array(7).fill("测试"));
    expect(cards.map((card) => card.toolName)).toEqual(seedPlatformCapabilities.businessTools.map((tool) => tool.name));
    expect(JSON.stringify(cards)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("summarizes mock IO results in user-readable language", () => {
    const result = {
      agentKey: "procure-flow",
      toolName: "create_purchase_order",
      label: "创建采购订单",
      stage: "PO",
      riskLevel: "medium",
      defaultExecution: "auto",
      inputSummary: {
        fields: { vendor: "100012", material: "HT-1000" },
        redactedFieldCount: 0
      },
      check: {
        ready: true,
        missingFields: [],
        warnings: [],
        requiresConfirmation: false,
        preview: {}
      },
      executed: true,
      result: {
        success: true,
        businessObjectType: "PO",
        documentNumber: "4500001234",
        messages: [{ type: "S", id: "ZAGENT", number: "001", message: "Mock success" }]
      },
      execution: {
        mode: "mock-io-test",
        sapSystemKey: "s4-dev-300",
        sapClient: "300",
        sapIntent: "write",
        commitRequired: true,
        requiresHumanConfirmation: true,
        realSapCalled: false
      },
      durationMs: 10,
      createdAt: "2026-06-28T00:00:00.000Z"
    } as SapToolIoTestResult;

    const cards = buildToolIoCards({
      tools: seedPlatformCapabilities.businessTools,
      options,
      results: { create_purchase_order: result },
      testingToolName: null
    });

    const card = cards.find((item) => item.toolName === "create_purchase_order");
    expect(card?.resultSummary).toMatchObject({
      readiness: "输入完整",
      output: "4500001234",
      executionMode: "mock-io-test",
      realSapCalled: "未调用真实 SAP"
    });
  });

  it("keeps a tool disabled when its backend test option is unavailable", () => {
    const cards = buildToolIoCards({
      tools: seedPlatformCapabilities.businessTools,
      options: options.filter((option) => option.toolName !== "verify_invoice"),
      results: {},
      testingToolName: null
    });

    const invoiceCard = cards.find((card) => card.toolName === "verify_invoice");
    expect(invoiceCard).toMatchObject({
      canTest: false,
      buttonLabel: "API 未就绪"
    });
  });
});
