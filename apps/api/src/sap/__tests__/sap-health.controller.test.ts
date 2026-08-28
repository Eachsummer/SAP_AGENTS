import "reflect-metadata";
import { describe, expect, it } from "vitest";
import { SapHealthController } from "../sap-health.controller.js";
import { SapHealthService } from "../sap-health.service.js";

describe("SAP health controller", () => {
  it("exposes sap-health as an admin-only Phase 4 readiness route", async () => {
    expect(Reflect.getMetadata("path", SapHealthController)).toBe("sap-health");

    const controller = new SapHealthController(({
      check: async () => ({
        status: "mock",
        executionMode: "mock",
        systemKey: "s4-dev-300",
        displayName: "S/4HANA DEV 300",
        endpoint: "https://sap-dev.example.internal/sap/bc/soap/rfc",
        client: "300",
        mockMode: true,
        writeEnabled: false,
        paymentExecutionEnabled: false,
        executorReady: false,
        pingExecuted: false,
        safeOperation: "not-executed",
        checkedAt: "2026-06-27T00:00:00.000Z",
        credentialBridge: {
          accountRefReady: false,
          secretRefReady: false
        },
        checks: [],
        message: "mock",
        nextAction: "configure DEV/Sandbox"
      })
    } as unknown) as SapHealthService);

    expect(() => controller.getHealth("user")).toThrow("Administrator role is required");
    await expect(controller.getHealth("admin")).resolves.toMatchObject({
      status: "mock",
      systemKey: "s4-dev-300",
      pingExecuted: false
    });
  });
});
