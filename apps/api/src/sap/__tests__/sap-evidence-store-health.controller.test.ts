import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { SapEvidenceStoreHealthController } from "../sap-evidence-store-health.controller.js";
import { SapEvidenceStoreHealthService } from "../sap-evidence-store-health.service.js";
import type { SapToolSmokeEvidenceStore } from "../sap-tool-smoke-evidence.store.js";

describe("SAP evidence store health API", () => {
  it("is administrator-only and reports memory storage as unsuitable for handoff", async () => {
    const store: SapToolSmokeEvidenceStore = {
      save: async (item) => item,
      list: async () => [],
      get: async () => undefined,
      getInfo: () => ({ driver: "memory", persistent: false }),
      checkHealth: async () => ({
        driver: "memory",
        persistent: false,
        reachable: true,
        schemaReady: true,
        evidenceCount: 0
      })
    };
    const controller = new SapEvidenceStoreHealthController(new SapEvidenceStoreHealthService(store));

    expect(Reflect.getMetadata("path", SapEvidenceStoreHealthController)).toBe("sap-evidence-store-health");
    expect(() => controller.get("user")).toThrow(ForbiddenException);
    await expect(controller.get("admin")).resolves.toMatchObject({
      status: "degraded",
      driver: "memory",
      persistent: false,
      reachable: true,
      schemaReady: true,
      handoffReady: false,
      evidenceCount: 0
    });
  });

  it("reports Prisma as handoff-ready only after the database table is reachable", async () => {
    const store: SapToolSmokeEvidenceStore = {
      save: async (item) => item,
      list: async () => [],
      get: async () => undefined,
      getInfo: () => ({ driver: "prisma", persistent: true }),
      checkHealth: async () => ({
        driver: "prisma",
        persistent: true,
        reachable: true,
        schemaReady: true,
        evidenceCount: 7
      })
    };
    const controller = new SapEvidenceStoreHealthController(new SapEvidenceStoreHealthService(store));

    await expect(controller.get("admin")).resolves.toMatchObject({
      status: "ready",
      driver: "prisma",
      handoffReady: true,
      evidenceCount: 7,
      nextAction: "Persistent Phase 4 evidence storage is reachable."
    });
  });

  it("returns a sanitized error when persistent storage cannot be reached", async () => {
    const store: SapToolSmokeEvidenceStore = {
      save: async (item) => item,
      list: async () => [],
      get: async () => undefined,
      getInfo: () => ({ driver: "prisma", persistent: true }),
      checkHealth: async () => {
        throw new Error("password=secret postgres://admin:secret@db:5432/sap_agents");
      }
    };
    const controller = new SapEvidenceStoreHealthController(new SapEvidenceStoreHealthService(store));

    const result = await controller.get("admin");

    expect(result).toMatchObject({
      status: "error",
      driver: "prisma",
      persistent: true,
      reachable: false,
      schemaReady: false,
      handoffReady: false
    });
    expect(JSON.stringify(result)).not.toMatch(/secret|postgres:\/\/|password=/i);
  });
});
