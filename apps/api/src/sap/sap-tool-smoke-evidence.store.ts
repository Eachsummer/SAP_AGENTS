import type { AgentKey, SapActionResult, ToolCheckResult } from "@sap-agents/shared";

export type SafeSapActionResult = Omit<SapActionResult, "raw"> & {
  raw?: Record<string, unknown>;
};

export type SapToolSmokeEvidence = {
  evidenceId: string;
  agentKey: AgentKey;
  toolName: string;
  actor: string;
  inputSummary: {
    fields: Record<string, unknown>;
    redactedFieldCount: number;
  };
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  check: ToolCheckResult;
  result: SafeSapActionResult;
  execution: {
    mode: string;
    sapSystemKey: string;
    sapClient: string;
    executorReady: boolean;
    sapIntent: "read" | "write";
    commitRequired: boolean;
    realModeAllowed: boolean;
  };
  durationMs: number;
  createdAt: string;
};

export type SapToolSmokeEvidenceStore = {
  save(evidence: SapToolSmokeEvidence): Promise<SapToolSmokeEvidence>;
  list(): Promise<SapToolSmokeEvidence[]>;
  get(evidenceId: string): Promise<SapToolSmokeEvidence | undefined>;
  getInfo?(): {
    driver: "memory" | "prisma";
    persistent: boolean;
    warning?: string;
  };
  checkHealth(): Promise<{
    driver: "memory" | "prisma";
    persistent: boolean;
    reachable: boolean;
    schemaReady: boolean;
    evidenceCount: number;
  }>;
};
