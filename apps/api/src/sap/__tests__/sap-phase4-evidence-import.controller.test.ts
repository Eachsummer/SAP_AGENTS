import "reflect-metadata";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { afterEach, describe, expect, it } from "vitest";
import { activateMockSapSystem } from "../../platform/config/platform-config.mock.js";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { InMemorySapToolSmokeEvidenceStore } from "../in-memory-sap-tool-smoke-evidence.store.js";
import { SapPhase4EvidenceImportController } from "../sap-phase4-evidence-import.controller.js";
import { SapPhase4EvidenceImportService } from "../sap-phase4-evidence-import.service.js";
import { SapPhase4ReadinessController } from "../sap-phase4-readiness.controller.js";
import { SapPhase4ReadinessService } from "../sap-phase4-readiness.service.js";

function createControllers() {
  const config = new PlatformConfigService();
  const store = new InMemorySapToolSmokeEvidenceStore();
  const importService = new SapPhase4EvidenceImportService(config, store);
  const readinessService = new SapPhase4ReadinessService(config, store);
  return {
    config,
    importController: new SapPhase4EvidenceImportController(importService),
    readinessController: new SapPhase4ReadinessController(readinessService)
  };
}

describe("SAP Phase 4 evidence import API", () => {
  afterEach(() => {
    activateMockSapSystem("s4-dev-300");
  });

  it("uses sap-phase4-evidence as an administrator-only route", async () => {
    const { importController } = createControllers();

    expect(Reflect.getMetadata("path", SapPhase4EvidenceImportController)).toBe("sap-phase4-evidence");
    expect(() =>
      importController.importEvidence("user", "corp\\validator", {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        evidenceType: "read-smoke",
        documentNumber: "PAY-PROP-2026-0001",
        message: "Status read in DEV.",
        reviewedBy: "corp\\validator"
      })
    ).toThrow(ForbiddenException);
  });

  it("imports reviewed read smoke evidence and updates readiness", async () => {
    const { importController, readinessController } = createControllers();

    const evidence = await importController.importEvidence("admin", "corp\\validator", {
      agentKey: "procure-flow",
      toolName: "query_payment_status",
      evidenceType: "read-smoke",
      documentNumber: "PAY-PROP-2026-0001",
      message: "DEV read smoke returned a payment proposal status.",
      reviewedBy: "corp\\validator"
    });

    const readiness = await readinessController.get("admin");
    expect(evidence.evidenceId).toMatch(/^IMPORT-/);
    expect(evidence.execution).toMatchObject({
      mode: "real-read-ready",
      sapIntent: "read",
      realModeAllowed: true
    });
    expect(readiness.tools.find((tool) => tool.toolName === "query_payment_status")).toMatchObject({
      smokeValidated: true,
      latestEvidenceId: evidence.evidenceId
    });
    expect(JSON.stringify(evidence)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("imports reviewed write validation evidence and updates readiness", async () => {
    const { importController, readinessController } = createControllers();

    const evidence = await importController.importEvidence("admin", "corp\\validator", {
      agentKey: "procure-flow",
      toolName: "create_purchase_requisition",
      evidenceType: "write-validation",
      documentNumber: "1000000010",
      documentYear: "2026",
      message: "DEV write validation created the PR and reviewed commit evidence.",
      reviewedBy: "corp\\validator",
      inputSummary: {
        material: "HT-1000",
        quantity: 5,
        plant: "1000"
      }
    });

    const readiness = await readinessController.get("admin");
    expect(evidence.execution).toMatchObject({
      mode: "real-write-ready",
      sapIntent: "write",
      commitRequired: true
    });
    expect(readiness.tools.find((tool) => tool.toolName === "create_purchase_requisition")).toMatchObject({
      writeValidated: true,
      latestEvidenceId: evidence.evidenceId
    });
  });

  it("imports a complete reviewed evidence batch and completes Phase 4 readiness", async () => {
    const { importController, readinessController } = createControllers();

    const result = await importController.importBatch("admin", "corp\\validator", {
      items: [
        ["create_purchase_requisition", "write-validation", "1000000010"],
        ["create_purchase_order", "write-validation", "4500001234"],
        ["simulate_goods_receipt", "simulation-smoke", "GR-SIM-OK"],
        ["post_goods_receipt", "write-validation", "5000012345"],
        ["verify_invoice", "write-validation", "5105600010"],
        ["create_payment_proposal", "write-validation", "PAY-PROP-2026-0001"],
        ["query_payment_status", "read-smoke", "PAY-PROP-2026-0001"]
      ].map(([toolName, evidenceType, documentNumber]) => ({
        agentKey: "procure-flow" as const,
        toolName,
        evidenceType: evidenceType as "read-smoke" | "simulation-smoke" | "write-validation",
        documentNumber,
        message: `${toolName} reviewed in DEV/Sandbox.`,
        reviewedBy: "corp\\validator"
      }))
    });

    const readiness = await readinessController.get("admin");
    expect(result.imported).toHaveLength(7);
    expect(readiness.completed).toBe(true);
    expect(readiness.blockers).toEqual([]);
    expect(readiness.tools.every((tool) => tool.done)).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("rejects an unsafe evidence batch without saving partial evidence", async () => {
    const { importController, readinessController } = createControllers();

    await expect(
      importController.importBatch("admin", "corp\\validator", {
        items: [
          {
            agentKey: "procure-flow",
            toolName: "query_payment_status",
            evidenceType: "read-smoke",
            documentNumber: "PAY-PROP-2026-0001",
            message: "Safe first evidence",
            reviewedBy: "corp\\validator"
          },
          {
            agentKey: "procure-flow",
            toolName: "create_purchase_order",
            evidenceType: "write-validation",
            documentNumber: "4500001234",
            message: "Unsafe BAPI_PO_CREATE1 evidence",
            reviewedBy: "corp\\validator"
          }
        ]
      })
    ).rejects.toThrow(BadRequestException);

    const readiness = await readinessController.get("admin");
    expect(readiness.tools.find((tool) => tool.toolName === "query_payment_status")?.done).toBe(false);
    expect(readiness.tools.find((tool) => tool.toolName === "create_purchase_order")?.done).toBe(false);
  });

  it("rejects template-only evidence items so generated worksheets cannot be imported accidentally", async () => {
    const { importController } = createControllers();

    await expect(
      importController.importEvidence("admin", "corp\\validator", {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        evidenceType: "read-smoke",
        documentNumber: "PAY-PROP-2026-0001",
        message: "Template row that still needs reviewer replacement.",
        reviewedBy: "corp\\validator",
        inputSummary: {
          templateOnly: true,
          validationSource: "generated-phase4-template"
        }
      })
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects raw SAP selectors, secrets, evidence type mismatch, and production imports", async () => {
    const { config, importController } = createControllers();

    await expect(
      importController.importEvidence("admin", "corp\\validator", {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        evidenceType: "read-smoke",
        message: "Validated by BAPI_PO_CREATE1",
        reviewedBy: "corp\\validator"
      })
    ).rejects.toThrow(BadRequestException);

    await expect(
      importController.importEvidence("admin", "corp\\validator", {
        agentKey: "procure-flow",
        toolName: "query_payment_status",
        evidenceType: "write-validation",
        message: "Wrong type",
        reviewedBy: "corp\\validator"
      })
    ).rejects.toThrow(BadRequestException);

    config.activateSapSystem("s4-prod-800");
    await expect(
      importController.importEvidence("admin", "corp\\validator", {
        agentKey: "procure-flow",
        toolName: "create_purchase_order",
        evidenceType: "write-validation",
        documentNumber: "4500001234",
        message: "Production import should be blocked.",
        reviewedBy: "corp\\validator"
      })
    ).rejects.toThrow(ForbiddenException);
  });
});
