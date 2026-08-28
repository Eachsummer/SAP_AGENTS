import "reflect-metadata";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { InMemorySapToolSmokeEvidenceStore } from "../in-memory-sap-tool-smoke-evidence.store.js";
import { SapWriteValidationController } from "../sap-write-validation.controller.js";
import { SapWriteValidationService } from "../sap-write-validation.service.js";

function createController() {
  const config = new PlatformConfigService();
  const service = new SapWriteValidationService(config, new InMemorySapToolSmokeEvidenceStore());
  return { controller: new SapWriteValidationController(service), config };
}

describe("SAP write validation API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME;
    delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD;
  });

  it("uses sap-write-validation as an administrator-only route", async () => {
    const { controller } = createController();

    expect(Reflect.getMetadata("path", SapWriteValidationController)).toBe("sap-write-validation");
    await expect(
      controller.run(
        "user",
        "corp\\buyer",
        {
          agentKey: "procure-flow",
          toolName: "create_purchase_requisition",
          input: {},
          acknowledgement: "DEV_SANDBOX_WRITE_VALIDATION"
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks write validation while the active SAP system is still in mock mode", async () => {
    const { controller } = createController();

    await expect(
      controller.run(
        "admin",
        "corp\\buyer",
        {
          agentKey: "procure-flow",
          toolName: "create_purchase_requisition",
          input: {
            material: "HT-1000",
            quantity: 5,
            plant: "1000",
            deliveryDate: "2026-06-15"
          },
          acknowledgement: "DEV_SANDBOX_WRITE_VALIDATION"
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("requires explicit DEV/Sandbox write validation acknowledgement", async () => {
    const { controller, config } = createController();
    prepareRealDevWriteConfig(config);

    await expect(
      controller.run(
        "admin",
        "corp\\buyer",
        {
          agentKey: "procure-flow",
          toolName: "create_purchase_requisition",
          input: {
            material: "HT-1000",
            quantity: 5,
            plant: "1000",
            deliveryDate: "2026-06-15"
          }
        }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("runs an approved DEV write validation through Business Tool and records sanitized evidence", async () => {
    const { controller, config } = createController();
    prepareRealDevWriteConfig(config);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_REQUISITION_CREATE.Response xmlns="urn:sap-com:document:sap:rfc:functions">
                <NUMBER>1000000010</NUMBER>
                <RETURN><TYPE>S</TYPE><ID>ME</ID><NUMBER>000</NUMBER><MESSAGE>Purchase requisition created in SAP DEV</MESSAGE></RETURN>
              </BAPI_REQUISITION_CREATE.Response>
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      )
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_TRANSACTION_COMMIT.Response xmlns="urn:sap-com:document:sap:rfc:functions" />
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      );
    vi.stubGlobal("fetch", fetchImpl);

    const result = await controller.run(
      "admin",
      "corp\\buyer",
      {
        agentKey: "procure-flow",
        toolName: "create_purchase_requisition",
        input: {
          material: "HT-1000",
          quantity: 5,
          plant: "1000",
          deliveryDate: "2026-06-15"
        },
        acknowledgement: "DEV_SANDBOX_WRITE_VALIDATION",
        comment: "DEV write validation for PR"
      }
    );

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      evidenceId: expect.stringMatching(/^WRITE-/),
      agentKey: "procure-flow",
      toolName: "create_purchase_requisition",
      actor: "corp\\buyer",
      result: {
        success: true,
        businessObjectType: "PR",
        documentNumber: "1000000010",
        messages: [{ type: "S", id: "ME", number: "000", message: "Purchase requisition created in SAP DEV" }]
      },
      execution: {
        mode: "real-write-ready",
        sapSystemKey: "s4-dev-300",
        sapClient: "301",
        executorReady: true,
        sapIntent: "write",
        commitRequired: true,
        realModeAllowed: true
      }
    });
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|top-secret|password|apiKey["]|token|Authorization/i);
  });

  it("blocks production write validation even when production config is edited", async () => {
    const { controller, config } = createController();
    config.updateSapSystem("s4-prod-800", {
      useMockTools: false,
      writeEnabled: true,
      paymentExecutionEnabled: true
    });
    config.activateSapSystem("s4-prod-800");

    await expect(
      controller.run(
        "admin",
        "corp\\buyer",
        {
          agentKey: "procure-flow",
          toolName: "create_purchase_requisition",
          input: {
            material: "HT-1000",
            quantity: 5,
            plant: "1000",
            deliveryDate: "2026-06-15"
          },
          acknowledgement: "DEV_SANDBOX_WRITE_VALIDATION"
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

function prepareRealDevWriteConfig(config: PlatformConfigService) {
  process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
  process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";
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
}
