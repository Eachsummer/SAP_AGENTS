import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { InMemorySapToolSmokeEvidenceStore } from "../in-memory-sap-tool-smoke-evidence.store.js";
import { SapPhase4ReadinessController } from "../sap-phase4-readiness.controller.js";
import { SapPhase4ReadinessService } from "../sap-phase4-readiness.service.js";

function createController() {
  const config = new PlatformConfigService();
  const store = new InMemorySapToolSmokeEvidenceStore();
  const service = new SapPhase4ReadinessService(config, store);
  return { config, controller: new SapPhase4ReadinessController(service), store };
}

describe("SAP Phase 4 readiness API", () => {
  it("uses sap-phase4-readiness as an administrator-only route", () => {
    const { controller } = createController();

    expect(Reflect.getMetadata("path", SapPhase4ReadinessController)).toBe("sap-phase4-readiness");
    expect(() => controller.get("user")).toThrow(ForbiddenException);
  });

  it("summarizes every first-version Business Tool without exposing raw SAP selectors", async () => {
    const { controller } = createController();

    const result = await controller.get("admin");

    expect(result.systemKey).toBe("s4-dev-300");
    expect(result.phase).toBe("Phase 4");
    expect(result.completed).toBe(false);
    expect(result.evidenceStore).toMatchObject({
      driver: "memory",
      persistent: false,
      warning: "Phase 4 evidence is stored in memory and will be lost when the API restarts."
    });
    expect(result.tools.map((tool) => tool.toolName)).toEqual([
      "create_purchase_requisition",
      "create_purchase_order",
      "simulate_goods_receipt",
      "post_goods_receipt",
      "verify_invoice",
      "create_payment_proposal",
      "query_payment_status"
    ]);
    expect(result.tools.find((tool) => tool.toolName === "query_payment_status")).toMatchObject({
      requiredEvidence: "read-smoke",
      ioTestReady: true,
      smokeValidated: false
    });
    expect(result.tools.find((tool) => tool.toolName === "create_purchase_order")).toMatchObject({
      requiredEvidence: "write-validation",
      ioTestReady: true,
      writePreflightReady: false,
      writeValidated: false
    });
    expect(JSON.stringify(result)).not.toMatch(/BAPI_|RFC_|Z_AGENT_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i);
  });

  it("uses sanitized evidence history to mark read smoke and write validation progress", async () => {
    const { controller, store } = createController();
    await store.save({
      evidenceId: "SMOKE-READ-1",
      agentKey: "procure-flow",
      toolName: "query_payment_status",
      actor: "corp\\validator",
      inputSummary: { fields: { vendor: "100012" }, redactedFieldCount: 0 },
      stage: "PAYMENT",
      riskLevel: "low",
      defaultExecution: "auto",
      check: { ready: true, missingFields: [], warnings: [], requiresConfirmation: false, preview: {} },
      result: { success: true, businessObjectType: "PAYMENT", messages: [] },
      execution: {
        mode: "real-read-ready",
        sapSystemKey: "s4-dev-300",
        sapClient: "300",
        executorReady: true,
        sapIntent: "read",
        commitRequired: false,
        realModeAllowed: true
      },
      durationMs: 12,
      createdAt: "2026-06-28T01:00:00.000Z"
    });
    await store.save({
      evidenceId: "WRITE-PR-1",
      agentKey: "procure-flow",
      toolName: "create_purchase_requisition",
      actor: "corp\\validator",
      inputSummary: { fields: { material: "HT-1000" }, redactedFieldCount: 0 },
      stage: "PR",
      riskLevel: "medium",
      defaultExecution: "auto",
      check: { ready: true, missingFields: [], warnings: [], requiresConfirmation: false, preview: {} },
      result: { success: true, businessObjectType: "PR", documentNumber: "1000000010", messages: [] },
      execution: {
        mode: "real-write-ready",
        sapSystemKey: "s4-dev-300",
        sapClient: "300",
        executorReady: true,
        sapIntent: "write",
        commitRequired: true,
        realModeAllowed: true
      },
      durationMs: 20,
      createdAt: "2026-06-28T01:01:00.000Z"
    });

    const result = await controller.get("admin");

    expect(result.tools.find((tool) => tool.toolName === "query_payment_status")).toMatchObject({
      smokeValidated: true,
      latestEvidenceId: "SMOKE-READ-1"
    });
    expect(result.tools.find((tool) => tool.toolName === "create_purchase_requisition")).toMatchObject({
      writeValidated: true,
      latestEvidenceId: "WRITE-PR-1"
    });
    expect(result.completed).toBe(false);
    expect(result.blockers.length).toBeGreaterThan(0);
  });

  it("does not count evidence from a different active SAP system/client", async () => {
    const { config, controller, store } = createController();
    await store.save({
      evidenceId: "SMOKE-READ-DEV-ONLY",
      agentKey: "procure-flow",
      toolName: "query_payment_status",
      actor: "corp\\validator",
      inputSummary: { fields: { vendor: "100012" }, redactedFieldCount: 0 },
      stage: "PAYMENT",
      riskLevel: "low",
      defaultExecution: "auto",
      check: { ready: true, missingFields: [], warnings: [], requiresConfirmation: false, preview: {} },
      result: { success: true, businessObjectType: "PAYMENT", messages: [] },
      execution: {
        mode: "real-read-ready",
        sapSystemKey: "s4-dev-300",
        sapClient: "300",
        executorReady: true,
        sapIntent: "read",
        commitRequired: false,
        realModeAllowed: true
      },
      durationMs: 12,
      createdAt: "2026-06-28T01:00:00.000Z"
    });

    config.activateSapSystem("s4-test-600");
    const result = await controller.get("admin");
    config.activateSapSystem("s4-dev-300");

    expect(result.systemKey).toBe("s4-test-600");
    expect(result.client).toBe("600");
    expect(result.tools.find((tool) => tool.toolName === "query_payment_status")).toMatchObject({
      smokeValidated: false,
      latestEvidenceId: undefined
    });
  });
});
