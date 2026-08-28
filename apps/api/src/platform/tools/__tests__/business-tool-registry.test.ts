import { describe, expect, it, vi } from "vitest";
import { createBusinessToolRegistry } from "../business-tool-registry.js";
import { sapBusinessTools } from "../../../sap/sap-tools.registry.js";
import type { ToolContext } from "@sap-agents/shared";

const realSapReadOnlyContext: ToolContext = {
  processId: "PF-DEMO",
  domainAccount: "corp\\demo.user",
  sapSystemId: "s4-dev-300",
  sapClient: "300",
  sapSystem: {
    systemKey: "s4-dev-300",
    displayName: "S/4HANA DEV 300",
    environment: "development",
    client: "300",
    soapRfcPath: "/sap/bc/soap/rfc",
    useMockTools: false,
    writeEnabled: false,
    paymentExecutionEnabled: false,
    credentialRef: "secret:sap-s4-dev-300",
    allowedBapis: ["Z_AGENT_PAYMENT_STATUS_QUERY"],
    lastHealthCheckStatus: "healthy"
  }
};

const realSapWriteContext: ToolContext = {
  ...realSapReadOnlyContext,
  sapSystem: {
    ...realSapReadOnlyContext.sapSystem!,
    writeEnabled: true,
    allowedBapis: ["BAPI_PO_CREATE1", "Z_AGENT_PAYMENT_STATUS_QUERY"]
  }
};

describe("Business tool registry", () => {
  it("resolves a tool by agent key and business tool name", () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const tool = registry.get("procure-flow", "create_purchase_requisition");

    expect(tool?.agentKey).toBe("procure-flow");
    expect(tool?.name).toBe("create_purchase_requisition");
  });

  it("keeps Agent-facing tool names business-oriented instead of raw SAP selectors", () => {
    expect(sapBusinessTools.map((tool) => tool.name).join(" ")).not.toMatch(/^(BAPI_|RFC_)|\/sap\/bc\/soap\/rfc/i);
  });

  it("checks missing fields and confirmation policy before execution", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const prCheck = await registry.get("procure-flow", "create_purchase_requisition")?.check(
      { material: "HT-1000" },
      { processId: "PF-DEMO", domainAccount: "corp\\demo.user", sapSystemId: "s4-dev-300", sapClient: "300" }
    );
    expect(prCheck?.ready).toBe(false);
    expect(prCheck?.missingFields).toEqual(expect.arrayContaining(["quantity", "plant", "deliveryDate"]));
    expect(prCheck?.requiresConfirmation).toBe(false);

    const poCheck = await registry.get("procure-flow", "create_purchase_order")?.check(
      { vendor: "100012", material: "HT-1000", quantity: 5, plant: "1000" },
      { processId: "PF-DEMO", domainAccount: "corp\\demo.user", sapSystemId: "s4-dev-300", sapClient: "300" }
    );
    expect(poCheck?.ready).toBe(false);
    expect(poCheck?.missingFields).toContain("deliveryDate");

    const grCheck = await registry.get("procure-flow", "post_goods_receipt")?.check(
      {
        purchaseOrderNumber: "4500001234",
        material: "HT-1000",
        quantity: 5,
        plant: "1000",
        storageLocation: "0001"
      },
      { processId: "PF-DEMO", domainAccount: "corp\\demo.user", sapSystemId: "s4-dev-300", sapClient: "300" }
    );
    expect(grCheck?.ready).toBe(true);
    expect(grCheck?.requiresConfirmation).toBe(true);
    expect(grCheck?.confirmationReason).toContain("requires user confirmation");
  });

  it("requires a payment proposal or vendor before querying payment status", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);
    const tool = registry.get("procure-flow", "query_payment_status");
    const context = {
      processId: "PF-DEMO",
      domainAccount: "corp\\demo.user",
      sapSystemId: "s4-dev-300",
      sapClient: "300"
    };

    await expect(tool?.check({}, context)).resolves.toMatchObject({
      ready: false,
      missingFields: ["vendorOrProposalId"]
    });
    await expect(tool?.check({ proposalId: "PAY-PROP-2026-0001" }, context)).resolves.toMatchObject({
      ready: true,
      missingFields: []
    });
  });

  it("returns execution metadata from the active runtime configuration instead of hardcoded SAP defaults", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const result = await registry.get("procure-flow", "create_purchase_order")?.execute(
      {
        vendor: "100012",
        material: "HT-1000",
        quantity: 5,
        plant: "1000"
      },
      {
        processId: "PF-DEMO",
        domainAccount: "corp\\demo.user",
        sapSystemId: "s4-test-600",
        sapClient: "600",
        sapSystem: {
          systemKey: "s4-test-600",
          displayName: "S/4HANA TEST 600",
          environment: "test",
          client: "600",
          soapRfcPath: "/sap/bc/soap/rfc",
          useMockTools: true,
          writeEnabled: false,
          paymentExecutionEnabled: false,
          credentialRef: "mock-secret:sap-s4-test-600",
          lastHealthCheckStatus: "warning"
        },
        llmProvider: {
          llmProviderKey: "anthropic-compatible-default",
          displayName: "Anthropic-compatible Provider",
          environment: "local",
          providerType: "anthropic-compatible",
          modelName: "claude-sonnet",
          apiKeyRef: "mock-secret:anthropic-compatible-default",
          allowedUseCases: ["intent_understanding"],
          lastHealthCheckStatus: "unknown"
        }
      }
    );

    expect(result?.raw).toMatchObject({
      executionMode: "mock",
      sapSystemKey: "s4-test-600",
      sapClient: "600",
      llmProviderKey: "anthropic-compatible-default",
      modelName: "claude-sonnet",
      writeEnabled: false,
      paymentExecutionEnabled: false
    });
  });

  it("blocks real SAP write tools when write execution is not enabled", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const result = await registry.get("procure-flow", "post_goods_receipt")?.execute(
      {
        purchaseOrderNumber: "4500001234",
        material: "HT-1000",
        quantity: 5,
        plant: "1000",
        storageLocation: "0001"
      },
      realSapReadOnlyContext
    );

    expect(result).toMatchObject({
      success: false,
      businessObjectType: "GR",
      messages: [expect.objectContaining({ type: "E" })]
    });
    expect(result?.documentNumber).toBeUndefined();
    expect(result?.messages[0]?.message).toContain("SAP write execution is disabled");
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|Authorization|token/i);
  });

  it("does not return fake status for real-read-ready tools without a SAP executor", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const result = await registry.get("procure-flow", "query_payment_status")?.execute({}, realSapReadOnlyContext);

    expect(result).toMatchObject({
      success: false,
      businessObjectType: "PAYMENT",
      raw: expect.objectContaining({
        executionMode: "real-read-ready",
        sapSystemKey: "s4-dev-300",
        sapClient: "300"
      })
    });
    expect(result?.documentNumber).toBeUndefined();
    expect(result?.messages[0]?.message).toContain("SAP executor is not configured");
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|Authorization|token/i);
  });

  it("does not return fake document numbers for real-write-ready tools without a SAP executor", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);

    const result = await registry.get("procure-flow", "create_purchase_order")?.execute(
      {
        vendor: "100012",
        material: "HT-1000",
        quantity: 5,
        plant: "1000"
      },
      realSapWriteContext
    );

    expect(result).toMatchObject({
      success: false,
      businessObjectType: "PO",
      raw: expect.objectContaining({ executionMode: "real-write-ready" })
    });
    expect(result?.documentNumber).toBeUndefined();
    expect(result?.messages[0]?.message).toContain("SAP executor is not configured");
  });

  it("calls an injected SAP executor for real-write-ready tools", async () => {
    const registry = createBusinessToolRegistry(sapBusinessTools);
    const sapExecutor = {
      call: vi.fn().mockResolvedValue({
        success: true,
        businessObjectType: "PO",
        documentNumber: "4500009999",
        messages: [{ type: "S", message: "Created by SAP DEV" }]
      })
    };

    const result = await registry.get("procure-flow", "create_purchase_order")?.execute(
      {
        vendor: "100012",
        material: "HT-1000",
        quantity: 5,
        plant: "1000"
      },
      { ...realSapWriteContext, sapExecutor }
    );

    expect(sapExecutor.call).toHaveBeenCalledWith(
      expect.objectContaining({
        functionName: "BAPI_PO_CREATE1",
        commit: true,
        payload: expect.objectContaining({
          POHEADER: expect.objectContaining({ VENDOR: "100012" })
        })
      })
    );
    expect(result?.documentNumber).toBe("4500009999");
    expect(result?.raw).toMatchObject({ executionMode: "real-write-ready", sapSystemKey: "s4-dev-300" });
  });
});
