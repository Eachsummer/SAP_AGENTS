import type { Provider } from "@nestjs/common";
import type { SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";
import { InMemorySapToolSmokeEvidenceStore } from "./in-memory-sap-tool-smoke-evidence.store.js";
import { PrismaSapToolSmokeEvidenceStore } from "./prisma-sap-tool-smoke-evidence.store.js";

export const SAP_TOOL_SMOKE_EVIDENCE_STORE = Symbol("SAP_TOOL_SMOKE_EVIDENCE_STORE");

export type SapToolSmokeEvidenceStoreDriver = "memory" | "prisma";

export function createSapToolSmokeEvidenceStore(input: { driver?: string; databaseUrl?: string } = {}): SapToolSmokeEvidenceStore {
  const driver = normalizeDriver(input.driver);
  if (driver === "prisma") {
    if (!input.databaseUrl) {
      throw new Error("DATABASE_URL is required when SAP_SMOKE_EVIDENCE_STORE=prisma");
    }
    return new PrismaSapToolSmokeEvidenceStore();
  }
  return new InMemorySapToolSmokeEvidenceStore();
}

export const sapToolSmokeEvidenceStoreProvider: Provider = {
  provide: SAP_TOOL_SMOKE_EVIDENCE_STORE,
  useFactory: () =>
    createSapToolSmokeEvidenceStore({
      driver: process.env.SAP_SMOKE_EVIDENCE_STORE,
      databaseUrl: process.env.DATABASE_URL
    })
};

function normalizeDriver(driver: string | undefined): SapToolSmokeEvidenceStoreDriver {
  if (driver === "prisma") return "prisma";
  return "memory";
}
