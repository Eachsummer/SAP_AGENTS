import { Inject, Injectable } from "@nestjs/common";
import { SAP_TOOL_SMOKE_EVIDENCE_STORE } from "./sap-tool-smoke-evidence-store.provider.js";
import type { SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";

@Injectable()
export class SapEvidenceStoreHealthService {
  constructor(@Inject(SAP_TOOL_SMOKE_EVIDENCE_STORE) private readonly evidenceStore: SapToolSmokeEvidenceStore) {}

  async get() {
    const checkedAt = new Date().toISOString();
    const info = this.evidenceStore.getInfo?.() ?? {
      driver: "memory" as const,
      persistent: false
    };

    try {
      const health = await this.evidenceStore.checkHealth();
      const handoffReady = health.persistent && health.reachable && health.schemaReady;
      return {
        status: handoffReady ? ("ready" as const) : ("degraded" as const),
        ...health,
        handoffReady,
        checkedAt,
        nextAction: handoffReady
          ? "Persistent Phase 4 evidence storage is reachable."
          : "Set SAP_SMOKE_EVIDENCE_STORE=prisma and verify the PostgreSQL evidence table before DEV/Sandbox handoff."
      };
    } catch {
      return {
        status: "error" as const,
        driver: info.driver,
        persistent: info.persistent,
        reachable: false,
        schemaReady: false,
        evidenceCount: 0,
        handoffReady: false,
        checkedAt,
        nextAction: "Verify DATABASE_URL, PostgreSQL reachability, and the Prisma schema before DEV/Sandbox handoff."
      };
    }
  }
}
