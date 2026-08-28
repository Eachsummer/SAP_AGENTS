import type { SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";

export class InMemorySapToolSmokeEvidenceStore implements SapToolSmokeEvidenceStore {
  private readonly evidence = new Map<string, SapToolSmokeEvidence>();

  constructor(private readonly limit = 20) {}

  async save(evidence: SapToolSmokeEvidence): Promise<SapToolSmokeEvidence> {
    this.evidence.set(evidence.evidenceId, evidence);
    this.trim();
    return evidence;
  }

  async list(): Promise<SapToolSmokeEvidence[]> {
    return [...this.evidence.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, this.limit);
  }

  async get(evidenceId: string): Promise<SapToolSmokeEvidence | undefined> {
    return this.evidence.get(evidenceId);
  }

  getInfo(): ReturnType<NonNullable<SapToolSmokeEvidenceStore["getInfo"]>> {
    return {
      driver: "memory" as const,
      persistent: false,
      warning: "Phase 4 evidence is stored in memory and will be lost when the API restarts."
    };
  }

  async checkHealth(): Promise<Awaited<ReturnType<SapToolSmokeEvidenceStore["checkHealth"]>>> {
    return {
      driver: "memory",
      persistent: false,
      reachable: true,
      schemaReady: true,
      evidenceCount: this.evidence.size
    };
  }

  private trim() {
    const overflow = [...this.evidence.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(this.limit);

    for (const item of overflow) {
      this.evidence.delete(item.evidenceId);
    }
  }
}
