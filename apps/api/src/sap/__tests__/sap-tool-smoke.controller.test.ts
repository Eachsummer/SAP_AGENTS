import "reflect-metadata";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { InMemorySapToolSmokeEvidenceStore } from "../in-memory-sap-tool-smoke-evidence.store.js";
import { SapToolSmokeController } from "../sap-tool-smoke.controller.js";
import { SapToolSmokeService } from "../sap-tool-smoke.service.js";

function createController() {
  const config = new PlatformConfigService();
  const service = new SapToolSmokeService(config, new InMemorySapToolSmokeEvidenceStore());
  return new SapToolSmokeController(service);
}

function createControllerWithConfig() {
  const config = new PlatformConfigService();
  const service = new SapToolSmokeService(config, new InMemorySapToolSmokeEvidenceStore());
  return { controller: new SapToolSmokeController(service), config };
}

describe("SAP Tool smoke API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME;
    delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD;
  });

  it("uses sap-tool-smoke as the administrator-only Tool smoke route", () => {
    expect(Reflect.getMetadata("path", SapToolSmokeController)).toBe("sap-tool-smoke");
  });

  it("requires administrator role", async () => {
    const controller = createController();

    await expect(
      controller.runSmoke(
        "user",
        undefined,
        {
          agentKey: "procure-flow",
          toolName: "query_payment_status",
          input: { vendor: "100012" }
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("runs a low-risk Business Tool smoke without exposing raw BAPI/RFC selectors", async () => {
    const controller = createController();

    const result = await controller.runSmoke(
      "admin",
      "corp\\sap.validator",
      {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        input: { vendor: "100012", proposalId: "PAY-PROP-2026-0001" }
      }
    );

    expect(result).toMatchObject({
      evidenceId: expect.stringMatching(/^SMOKE-/),
      agentKey: "procure-flow",
      toolName: "query_payment_status",
      actor: "corp\\sap.validator",
      inputSummary: {
        fields: {
          vendor: "100012",
          proposalId: "PAY-PROP-2026-0001"
        },
        redactedFieldCount: 0
      },
      check: { ready: true, requiresConfirmation: false },
      result: {
        success: true,
        businessObjectType: "PAYMENT"
      },
      execution: {
        mode: "mock",
        sapSystemKey: "s4-dev-300",
        sapClient: "300",
        sapIntent: "read",
        commitRequired: false,
        realModeAllowed: true
      }
    });
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("records safe smoke evidence for administrator review", async () => {
    const controller = createController();

    const created = await controller.runSmoke(
      "admin",
      "corp\\sap.validator",
      {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        input: { vendor: "100012", proposalId: "PAY-PROP-2026-0001" }
      }
    );

    const history = await controller.listSmokeHistory("admin");
    const detail = await controller.getSmokeEvidence("admin", created.evidenceId);

    expect(history[0]).toMatchObject({
      evidenceId: expect.stringMatching(/^SMOKE-/),
      agentKey: "procure-flow",
      toolName: "query_payment_status",
      actor: "corp\\sap.validator",
      inputSummary: expect.objectContaining({
        fields: expect.objectContaining({ vendor: "100012" }),
        redactedFieldCount: 0
      }),
      durationMs: expect.any(Number),
      result: { success: true },
      execution: {
        mode: "mock",
        sapSystemKey: "s4-dev-300",
        sapClient: "300"
      }
    });
    expect(detail).toEqual(history[0]);
    expect(JSON.stringify(history)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("redacts sensitive smoke input fields while keeping safe business fields", async () => {
    const controller = createController();

    const result = await controller.runSmoke(
      "admin",
      "corp\\sap.validator",
      {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        input: {
          vendor: "100012",
          apiKey: "secret-api-key",
          password: "secret-password"
        }
      }
    );

    expect(result.inputSummary).toEqual({
      fields: { vendor: "100012" },
      redactedFieldCount: 2
    });
    expect(JSON.stringify(result)).not.toMatch(/secret-api-key|secret-password|apiKey["]|password/i);
  });

  it("requires administrator role for smoke evidence history", async () => {
    const controller = createController();

    await expect(controller.listSmokeHistory("user")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("requires administrator role for smoke evidence detail", async () => {
    const controller = createController();

    await expect(controller.getSmokeEvidence("user", "SMOKE-DOES-NOT-MATTER")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("returns not found for an unknown smoke evidence id", async () => {
    const controller = createController();

    await expect(controller.getSmokeEvidence("admin", "SMOKE-UNKNOWN")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("lists only administrator-safe smoke options from the Business Tool registry", async () => {
    const controller = createController();

    const options = await controller.listSmokeOptions("admin");
    const paymentStatus = options.find((option) => option.toolName === "query_payment_status");
    const goodsReceiptSimulation = options.find((option) => option.toolName === "simulate_goods_receipt");

    expect(options.map((option) => option.toolName)).toEqual(["query_payment_status", "simulate_goods_receipt"]);
    expect(options.map((option) => option.toolName)).toEqual(expect.arrayContaining(["query_payment_status", "simulate_goods_receipt"]));
    expect(options.map((option) => option.toolName)).not.toContain("post_goods_receipt");
    expect(paymentStatus).toMatchObject({
      validationOrder: 1,
      sapIntent: "read",
      commitRequired: false,
      realModeAllowed: true
    });
    expect(goodsReceiptSimulation).toMatchObject({
      validationOrder: 2,
      sapIntent: "read",
      commitRequired: false,
      realModeAllowed: true
    });
    expect(options.every((option) => option.agentKey === "procure-flow")).toBe(true);
    expect(JSON.stringify(options)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("requires administrator role for smoke options", async () => {
    const controller = createController();

    await expect(controller.listSmokeOptions("user")).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks high-risk or confirmation-required tools from smoke execution", async () => {
    const controller = createController();

    await expect(
      controller.runSmoke(
        "admin",
        undefined,
        {
          agentKey: "procure-flow",
          toolName: "post_goods_receipt",
          input: {
            purchaseOrderNumber: "4500001234",
            material: "HT-1000",
            quantity: 5,
            plant: "1000",
            storageLocation: "0001"
          }
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks business tools that are not registered as approved smoke scenarios", async () => {
    const controller = createController();

    await expect(
      controller.runSmoke(
        "admin",
        undefined,
        {
          agentKey: "procure-flow",
          toolName: "create_purchase_order",
          input: {
            vendor: "100012",
            material: "HT-1000",
            quantity: 5,
            plant: "1000"
          }
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks non-read smoke execution when the active SAP system is in real mode", async () => {
    const { controller, config } = createControllerWithConfig();
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: true,
        paymentExecutionEnabled: false
      });
      config.activateSapSystem("s4-dev-300");

      await expect(
        controller.runSmoke(
          "admin",
          undefined,
          {
            agentKey: "procure-flow",
            toolName: "create_purchase_order",
            input: {
              vendor: "100012",
              material: "HT-1000",
              quantity: 5,
              plant: "1000"
            }
          }
        )
      ).rejects.toBeInstanceOf(ForbiddenException);
    } finally {
      delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME;
      delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD;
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

  it("blocks real read-only smoke execution until the SAP executor preflight is ready", async () => {
    const { controller, config } = createControllerWithConfig();

    try {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: false,
        paymentExecutionEnabled: false
      });
      config.activateSapSystem("s4-dev-300");

      await expect(
        controller.runSmoke(
          "admin",
          "corp\\sap.validator",
          {
            agentKey: "procure-flow",
            toolName: "query_payment_status",
            input: {
              vendor: "100012",
              proposalId: "PAY-PROP-2026-0001"
            }
          }
        )
      ).rejects.toBeInstanceOf(ForbiddenException);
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

  it("runs approved real read-only smoke through the SAP executor without exposing raw transport details", async () => {
    const { controller, config } = createControllerWithConfig();
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(`<?xml version="1.0"?>
        <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
          <SOAP-ENV:Body>
            <Z_AGENT_PAYMENT_STATUS_QUERY.Response xmlns="urn:sap-com:document:sap:rfc:functions">
              <PROPOSALID>PAY-STATUS-OPEN</PROPOSALID>
              <RETURN>
                <TYPE>S</TYPE>
                <ID>ZPAY</ID>
                <NUMBER>000</NUMBER>
                <MESSAGE>Payment proposal status read from SAP DEV</MESSAGE>
              </RETURN>
            </Z_AGENT_PAYMENT_STATUS_QUERY.Response>
          </SOAP-ENV:Body>
        </SOAP-ENV:Envelope>`)
    );
    vi.stubGlobal("fetch", fetchImpl);
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: false,
        paymentExecutionEnabled: false
      });
      config.activateSapSystem("s4-dev-300");

      const result = await controller.runSmoke(
        "admin",
        "corp\\sap.validator",
        {
          agentKey: "procure-flow",
          toolName: "query_payment_status",
          input: {
            vendor: "100012",
            proposalId: "PAY-PROP-2026-0001"
          }
        }
      );

      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://sap-dev.corp.internal/sap/bc/soap/rfc?sap-client=301");
      expect(result).toMatchObject({
        result: {
          success: true,
          documentNumber: "PAY-STATUS-OPEN",
          messages: [{ type: "S", id: "ZPAY", number: "000", message: "Payment proposal status read from SAP DEV" }]
        },
        execution: {
          mode: "real-read-ready",
          sapSystemKey: "s4-dev-300",
          sapClient: "301",
          executorReady: true,
          sapIntent: "read",
          commitRequired: false,
          realModeAllowed: true
        }
      });
      expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|top-secret|password|apiKey["]|token|Authorization/i);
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

  it("blocks real SAP smoke when the mapped function is not in the active system allowlist", async () => {
    const { controller, config } = createControllerWithConfig();
    const fetchImpl = vi.fn().mockResolvedValue(new Response("<ok />"));
    vi.stubGlobal("fetch", fetchImpl);
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: false,
        paymentExecutionEnabled: false,
        allowedBapis: ["BAPI_PO_CREATE1"]
      });
      config.activateSapSystem("s4-dev-300");

      const result = await controller.runSmoke(
        "admin",
        "corp\\sap.validator",
        {
          agentKey: "procure-flow",
          toolName: "query_payment_status",
          input: {
            vendor: "100012",
            proposalId: "PAY-PROP-2026-0001"
          }
        }
      );

      expect(fetchImpl).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        result: {
          success: false,
          businessObjectType: "PAYMENT",
          messages: [
            expect.objectContaining({
              type: "E",
              id: "ZAGENT",
              number: "405"
            })
          ]
        },
        execution: {
          mode: "real-read-ready",
          sapSystemKey: "s4-dev-300",
          sapClient: "301",
          sapIntent: "read",
          realModeAllowed: true
        }
      });
      expect(JSON.stringify(result)).not.toMatch(/Z_AGENT_PAYMENT_STATUS_QUERY|BAPI_|RFC_|\/sap\/bc\/soap\/rfc|top-secret|password|Authorization/i);
    } finally {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev-300.example.internal",
        client: "300",
        credentialRef: "mock-secret:sap-s4-dev-300",
        useMockTools: true,
        writeEnabled: false,
        paymentExecutionEnabled: false,
        allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE", "BAPI_TRANSACTION_COMMIT"]
      });
    }
  });

  it("runs real goods receipt simulation as TESTRUN without transaction commit", async () => {
    const { controller, config } = createControllerWithConfig();
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(`<?xml version="1.0"?>
        <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
          <SOAP-ENV:Body>
            <BAPI_GOODSMVT_CREATE.Response xmlns="urn:sap-com:document:sap:rfc:functions">
              <RETURN>
                <TYPE>S</TYPE>
                <ID>M7</ID>
                <NUMBER>000</NUMBER>
                <MESSAGE>Goods receipt simulation accepted by SAP DEV</MESSAGE>
              </RETURN>
            </BAPI_GOODSMVT_CREATE.Response>
          </SOAP-ENV:Body>
        </SOAP-ENV:Envelope>`)
    );
    vi.stubGlobal("fetch", fetchImpl);
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      config.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: false,
        paymentExecutionEnabled: false
      });
      config.activateSapSystem("s4-dev-300");

      const result = await controller.runSmoke(
        "admin",
        "corp\\sap.validator",
        {
          agentKey: "procure-flow",
          toolName: "simulate_goods_receipt",
          input: {
            purchaseOrderNumber: "4500001234",
            material: "HT-1000",
            quantity: 5,
            plant: "1000",
            storageLocation: "0001"
          }
        }
      );

      const requestBody = String(fetchImpl.mock.calls[0]?.[1]?.body);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://sap-dev.corp.internal/sap/bc/soap/rfc?sap-client=301");
      expect(requestBody).toContain("<BAPI_GOODSMVT_CREATE");
      expect(requestBody).toContain("<TESTRUN>X</TESTRUN>");
      expect(requestBody).toContain("<PO_NUMBER>4500001234</PO_NUMBER>");
      expect(requestBody).not.toContain("BAPI_TRANSACTION_COMMIT");
      expect(result).toMatchObject({
        toolName: "simulate_goods_receipt",
        result: {
          success: true,
          businessObjectType: "GR",
          messages: [{ type: "S", id: "M7", number: "000", message: "Goods receipt simulation accepted by SAP DEV" }]
        },
        execution: {
          mode: "real-read-ready",
          sapSystemKey: "s4-dev-300",
          sapClient: "301",
          executorReady: true,
          sapIntent: "read",
          commitRequired: false,
          realModeAllowed: true
        }
      });
      expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|top-secret|password|apiKey["]|token|Authorization/i);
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

  it("rejects unknown Business Tool names instead of accepting raw SAP selectors", async () => {
    const controller = createController();

    await expect(
      controller.runSmoke(
        "admin",
        undefined,
        {
          agentKey: "procure-flow",
          toolName: "BAPI_PO_CREATE1",
          input: {}
        }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
