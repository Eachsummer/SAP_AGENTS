import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { InMemorySapToolSmokeEvidenceStore } from "../in-memory-sap-tool-smoke-evidence.store.js";
import { SapPhase4EvidenceImportController } from "../sap-phase4-evidence-import.controller.js";
import { SapPhase4EvidenceImportService } from "../sap-phase4-evidence-import.service.js";
import { SapPhase4HandoffReportController } from "../sap-phase4-handoff-report.controller.js";
import { SapPhase4HandoffReportService } from "../sap-phase4-handoff-report.service.js";
import { SapPhase4ReadinessService } from "../sap-phase4-readiness.service.js";
import { getSapCredentialEnvKeys } from "../sap-executor.factory.js";
import type { SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "../sap-tool-smoke-evidence.store.js";

class PersistentTestEvidenceStore extends InMemorySapToolSmokeEvidenceStore implements SapToolSmokeEvidenceStore {
  getInfo() {
    return {
      driver: "prisma" as const,
      persistent: true
    };
  }

  async checkHealth() {
    return {
      driver: "prisma" as const,
      persistent: true,
      reachable: true,
      schemaReady: true,
      evidenceCount: (await this.list()).length
    };
  }
}

class UnreachablePersistentTestEvidenceStore extends PersistentTestEvidenceStore {
  async checkHealth(): ReturnType<PersistentTestEvidenceStore["checkHealth"]> {
    throw new Error("database unavailable");
  }
}

function completeBatch() {
  return {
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
  };
}

function createControllers(store: SapToolSmokeEvidenceStore = new InMemorySapToolSmokeEvidenceStore()) {
  const config = new PlatformConfigService();
  const readiness = new SapPhase4ReadinessService(config, store);
  return {
    config,
    importController: new SapPhase4EvidenceImportController(new SapPhase4EvidenceImportService(config, store)),
    reportController: new SapPhase4HandoffReportController(new SapPhase4HandoffReportService(config, store, readiness))
  };
}

function enableRealDevExecutor(config: PlatformConfigService) {
  const credentialRef = "secret:sap-s4-dev-300";
  const envKeys = getSapCredentialEnvKeys(credentialRef);
  process.env[envKeys.usernameKey] = "SAP_AGENT_TEST";
  process.env[envKeys.passwordKey] = "SAP_AGENT_TEST_SECRET";
  config.updateSapSystem("s4-dev-300", {
    useMockTools: false,
    writeEnabled: true,
    paymentExecutionEnabled: false,
    baseUrl: "https://sap-dev-300.corp.internal",
    client: "300",
    credentialRef
  });
  return () => {
    delete process.env[envKeys.usernameKey];
    delete process.env[envKeys.passwordKey];
    config.updateSapSystem("s4-dev-300", {
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      credentialRef: "mock-secret:sap-s4-dev-300"
    });
  };
}

describe("SAP Phase 4 handoff report API", () => {
  it("uses sap-phase4-handoff-report as an administrator-only route", () => {
    const { reportController } = createControllers();

    expect(Reflect.getMetadata("path", SapPhase4HandoffReportController)).toBe("sap-phase4-handoff-report");
    expect(() => reportController.get("user")).toThrow(ForbiddenException);
    expect(() => reportController.getMarkdown("user")).toThrow(ForbiddenException);
  });

  it("does not mark handoff ready when complete evidence is only in memory", async () => {
    const { importController, reportController } = createControllers();
    await importController.importBatch("admin", "corp\\validator", completeBatch());

    const report = await reportController.get("admin");

    expect(report.phase).toBe("Phase 4");
    expect(report.readiness.completed).toBe(true);
    expect(report.handoffStatus).toBe("not-ready");
    expect(report.signOffGates).toContainEqual(
      expect.objectContaining({
        key: "persistentEvidence",
        passed: false
      })
    );
    expect(report.tools).toHaveLength(7);
    expect(JSON.stringify(report)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("marks handoff ready when complete evidence is persisted", async () => {
    const store = new PersistentTestEvidenceStore();
    const { config, importController, reportController } = createControllers(store);
    const resetExecutor = enableRealDevExecutor(config);

    try {
      await importController.importBatch("admin", "corp\\validator", completeBatch());

      const report = await reportController.get("admin");

      expect(report.handoffStatus).toBe("ready-for-review");
      expect(report.signOffGates.every((gate) => gate.passed)).toBe(true);
      expect(report.tools.every((tool) => tool.done && tool.latestEvidenceId)).toBe(true);
      expect(report.tools.find((tool) => tool.toolName === "create_purchase_order")).toMatchObject({
        documentNumber: "4500001234",
        evidenceActor: "corp\\validator"
      });
    } finally {
      resetExecutor();
    }
  });

  it("renders a sanitized markdown handoff report for reviewers", async () => {
    const store = new PersistentTestEvidenceStore();
    const { config, importController, reportController } = createControllers(store);
    const resetExecutor = enableRealDevExecutor(config);

    try {
      await importController.importBatch("admin", "corp\\validator", completeBatch());

      const markdown = await reportController.getMarkdown("admin");

      expect(markdown).toContain("# Phase 4 SAP DEV/Sandbox Handoff Report");
      expect(markdown).toContain("Handoff status: ready-for-review");
      expect(markdown).toContain("create_purchase_order");
      expect(markdown).toContain("4500001234");
      expect(markdown).toContain("Payment remains proposal/status only");
      expect(markdown).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
    } finally {
      resetExecutor();
    }
  });

  it("does not mark handoff ready when complete persisted evidence exists but SAP executor is still mock", async () => {
    const store = new PersistentTestEvidenceStore();
    const { importController, reportController } = createControllers(store);
    await importController.importBatch("admin", "corp\\validator", completeBatch());

    const report = await reportController.get("admin");

    expect(report.handoffStatus).toBe("not-ready");
    expect(report.signOffGates).toContainEqual(
      expect.objectContaining({
        key: "realSapExecutor",
        passed: false
      })
    );
  });

  it("does not mark handoff ready when the configured persistent evidence table is unreachable", async () => {
    const store = new UnreachablePersistentTestEvidenceStore();
    const { config, importController, reportController } = createControllers(store);
    const resetExecutor = enableRealDevExecutor(config);

    try {
      await importController.importBatch("admin", "corp\\validator", completeBatch());

      const report = await reportController.get("admin");

      expect(report.handoffStatus).toBe("not-ready");
      expect(report.signOffGates).toContainEqual(
        expect.objectContaining({
          key: "persistentEvidence",
          passed: false,
          detail: "Persistent evidence storage is configured but not reachable."
        })
      );
    } finally {
      resetExecutor();
    }
  });

  it("does not use reviewed evidence from another SAP system/client for handoff readiness", async () => {
    const store = new PersistentTestEvidenceStore();
    const { config, importController, reportController } = createControllers(store);
    await importController.importBatch("admin", "corp\\validator", completeBatch());

    config.activateSapSystem("s4-test-600");
    const report = await reportController.get("admin");
    config.activateSapSystem("s4-dev-300");

    expect(report.system).toMatchObject({
      systemKey: "s4-test-600",
      client: "600"
    });
    expect(report.handoffStatus).toBe("not-ready");
    expect(report.readiness.completedTools).toBe(0);
    expect(report.signOffGates).toContainEqual(
      expect.objectContaining({
        key: "allToolsHaveEvidence",
        passed: false
      })
    );
  });

  it("summarizes missing evidence without exposing raw SAP selectors", async () => {
    const { reportController } = createControllers();

    const report = await reportController.get("admin");

    expect(report.handoffStatus).toBe("not-ready");
    expect(report.tools.filter((tool) => !tool.done)).toHaveLength(7);
    expect(report.nextAction).toContain("Continue collecting");
    expect(JSON.stringify(report)).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });
});
