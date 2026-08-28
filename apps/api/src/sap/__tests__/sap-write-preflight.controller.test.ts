import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { afterEach, describe, expect, it } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { SapWritePreflightController } from "../sap-write-preflight.controller.js";
import { SapWritePreflightService } from "../sap-write-preflight.service.js";

function createController() {
  const config = new PlatformConfigService();
  return { controller: new SapWritePreflightController(new SapWritePreflightService(config)), config };
}

describe("SAP write Tool preflight API", () => {
  afterEach(() => {
    delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME;
    delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD;
  });

  it("uses sap-write-preflight as an administrator-only route", async () => {
    const { controller } = createController();

    expect(Reflect.getMetadata("path", SapWritePreflightController)).toBe("sap-write-preflight");
    expect(() => controller.list("user")).toThrow(ForbiddenException);
  });

  it("returns write Tool readiness without exposing raw SAP function selectors", () => {
    const { controller } = createController();

    const result = controller.list("admin");
    const purchaseOrder = result.tools.find((tool) => tool.toolName === "create_purchase_order");
    const paymentProposal = result.tools.find((tool) => tool.toolName === "create_payment_proposal");

    expect(result).toMatchObject({
      systemKey: "s4-dev-300",
      client: "300",
      executionMode: "mock",
      writeValidationReady: false
    });
    expect(purchaseOrder).toMatchObject({
      toolName: "create_purchase_order",
      stage: "PO",
      intent: "write",
      commitRequired: true,
      readyForRealWrite: false
    });
    expect(paymentProposal).toMatchObject({
      toolName: "create_payment_proposal",
      stage: "PAYMENT",
      directPaymentExecutionAllowed: false
    });
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|Z_AGENT_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("marks approved DEV write Tools ready when real write configuration and credentials are present", () => {
    const { controller, config } = createController();
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: true,
        paymentExecutionEnabled: false,
        allowedBapis: [
          "BAPI_REQUISITION_CREATE",
          "BAPI_PO_CREATE1",
          "BAPI_GOODSMVT_CREATE",
          "BAPI_INCOMINGINVOICE_CREATE",
          "BAPI_TRANSACTION_COMMIT",
          "Z_AGENT_PAYMENT_PROPOSAL_CREATE"
        ]
      });
      config.activateSapSystem("s4-dev-300");

      const result = controller.list("admin");
      const purchaseOrder = result.tools.find((tool) => tool.toolName === "create_purchase_order");
      const goodsReceipt = result.tools.find((tool) => tool.toolName === "post_goods_receipt");

      expect(result).toMatchObject({
        systemKey: "s4-dev-300",
        client: "301",
        executionMode: "real-write-ready",
        writeValidationReady: true
      });
      expect(purchaseOrder).toMatchObject({
        readyForRealWrite: true,
        requiresHumanConfirmation: false,
        commitRequired: true
      });
      expect(goodsReceipt).toMatchObject({
        readyForRealWrite: true,
        requiresHumanConfirmation: true,
        commitRequired: true
      });
      expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|Z_AGENT_|\/sap\/bc\/soap\/rfc|top-secret|password|Authorization/i);
    } finally {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev-300.example.internal",
        client: "300",
        credentialRef: "mock-secret:sap-s4-dev-300",
        useMockTools: true,
        writeEnabled: false,
        paymentExecutionEnabled: false
      });
    }
  });

  it("keeps production write validation blocked even if configuration is edited", () => {
    const { controller, config } = createController();

    config.updateSapSystem("s4-prod-800", {
      useMockTools: false,
      writeEnabled: true,
      paymentExecutionEnabled: true
    });
    config.activateSapSystem("s4-prod-800");

    try {
      const result = controller.list("admin");

      expect(result.environment).toBe("production");
      expect(result.writeValidationReady).toBe(false);
      expect(result.tools.every((tool) => tool.readyForRealWrite === false)).toBe(true);
      expect(result.tools[0]?.blockers).toEqual(expect.arrayContaining(["Production SAP write validation is disabled in the MVP."]));
    } finally {
      config.activateSapSystem("s4-dev-300");
    }
  });
});
