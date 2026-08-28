import { Inject, Injectable } from "@nestjs/common";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { SAP_TOOL_SMOKE_EVIDENCE_STORE } from "./sap-tool-smoke-evidence-store.provider.js";
import type { SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";
import { createSapExecutorFromSystem } from "./sap-executor.factory.js";
import { SapPhase4ReadinessService } from "./sap-phase4-readiness.service.js";
import { isEvidenceStoreHandoffReady } from "./sap-evidence-store-handoff.js";

@Injectable()
export class SapPhase4HandoffReportService {
  constructor(
    @Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService,
    @Inject(SAP_TOOL_SMOKE_EVIDENCE_STORE) private readonly evidenceStore: SapToolSmokeEvidenceStore,
    @Inject(SapPhase4ReadinessService) private readonly readiness: SapPhase4ReadinessService
  ) {}

  async get() {
    const summary = this.platformConfig.getSummary();
    const readiness = await this.readiness.get();
    const evidence = await this.evidenceStore.list();
    const evidenceStoreHealth = await this.getEvidenceStoreHealth();
    const persistentEvidenceReady = isEvidenceStoreHandoffReady({
      ...evidenceStoreHealth,
      handoffReady:
        evidenceStoreHealth.persistent && evidenceStoreHealth.reachable && evidenceStoreHealth.schemaReady
    });
    const sapExecutorReady = Boolean(createSapExecutorFromSystem(summary.sapSystem));
    const tools = readiness.tools.map((tool) => {
      const latestEvidence = findLatestEvidence(evidence, tool.toolName, readiness.systemKey, readiness.client);
      return {
        agentKey: tool.agentKey,
        toolName: tool.toolName,
        stage: tool.stage,
        riskLevel: tool.riskLevel,
        requiredEvidence: tool.requiredEvidence,
        done: tool.done,
        latestEvidenceId: tool.latestEvidenceId,
        documentNumber: latestEvidence?.result.documentNumber,
        documentYear: latestEvidence?.result.documentYear,
        evidenceActor: latestEvidence?.actor,
        evidenceCreatedAt: latestEvidence?.createdAt,
        evidenceMode: latestEvidence?.execution.mode,
        sapIntent: latestEvidence?.execution.sapIntent,
        commitRequired: latestEvidence?.execution.commitRequired,
        message: latestEvidence?.result.messages[0]?.message,
        nextAction: tool.nextAction
      };
    });
    const signOffGates = [
      {
        key: "allToolsHaveEvidence",
        label: "All MVP Business Tools have reviewed evidence",
        passed: readiness.completed,
        detail: readiness.completed ? "All required Tool evidence is present." : `${readiness.blockers.length} Tool blockers remain.`
      },
      {
        key: "persistentEvidence",
        label: "Evidence is stored durably and the store is reachable",
        passed: persistentEvidenceReady,
        detail: persistentEvidenceReady
          ? `Evidence store: ${evidenceStoreHealth.driver}; schema reachable; ${evidenceStoreHealth.evidenceCount} records`
          : readiness.evidenceStore.persistent
            ? "Persistent evidence storage is configured but not reachable."
            : readiness.evidenceStore.warning ?? "Evidence store is not durable."
      },
      {
        key: "nonProduction",
        label: "Active SAP target is non-production",
        passed: readiness.environment !== "production",
        detail: `${readiness.displayName} / Client ${readiness.client}`
      },
      {
        key: "realSapExecutor",
        label: "Active SAP executor is real-ready",
        passed: !summary.sapSystem.useMockTools && sapExecutorReady,
        detail:
          !summary.sapSystem.useMockTools && sapExecutorReady
            ? `Real SAP executor is configured for ${readiness.displayName} / Client ${readiness.client}.`
            : "Active SAP target is still in mock mode or the executor cannot be created."
      },
      {
        key: "paymentBoundary",
        label: "Payment remains proposal/status only",
        passed: !summary.sapSystem.paymentExecutionEnabled,
        detail: summary.sapSystem.paymentExecutionEnabled ? "Payment execution is enabled and must be disabled." : "Direct payment execution is disabled."
      }
    ];
    const handoffReady = signOffGates.every((gate) => gate.passed);

    return {
      phase: "Phase 4" as const,
      generatedAt: new Date().toISOString(),
      handoffStatus: handoffReady ? "ready-for-review" : "not-ready",
      system: {
        systemKey: readiness.systemKey,
        displayName: readiness.displayName,
        environment: readiness.environment,
        client: readiness.client
      },
      evidenceStore: {
        ...readiness.evidenceStore,
        reachable: evidenceStoreHealth.reachable,
        schemaReady: evidenceStoreHealth.schemaReady,
        evidenceCount: evidenceStoreHealth.evidenceCount
      },
      readiness: {
        completed: readiness.completed,
        completedTools: readiness.tools.filter((tool) => tool.done).length,
        totalTools: readiness.tools.length,
        blockers: readiness.blockers
      },
      signOffGates,
      tools,
      safetyBoundaries: [
        "Frontend calls Backend API only.",
        "Agents call Business Tools, not raw SAP functions.",
        "No raw SOAP/XML or secret material in this report.",
        "Payment remains proposal/status only in the MVP."
      ],
      nextAction: handoffReady
        ? "Share this Phase 4 handoff report with SAP Basis, security, and business reviewers."
        : readiness.nextAction
    };
  }

  async getMarkdown() {
    return renderMarkdown(await this.get());
  }

  private async getEvidenceStoreHealth() {
    try {
      return await this.evidenceStore.checkHealth();
    } catch {
      const info = this.evidenceStore.getInfo?.() ?? {
        driver: "memory" as const,
        persistent: false
      };
      return {
        driver: info.driver,
        persistent: info.persistent,
        reachable: false,
        schemaReady: false,
        evidenceCount: 0
      };
    }
  }
}

function findLatestEvidence(evidence: SapToolSmokeEvidence[], toolName: string, systemKey: string, client: string) {
  return evidence
    .filter((item) => item.toolName === toolName && item.execution.sapSystemKey === systemKey && item.execution.sapClient === client)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

type Phase4HandoffReport = Awaited<ReturnType<SapPhase4HandoffReportService["get"]>>;

function renderMarkdown(report: Phase4HandoffReport) {
  const gateRows = report.signOffGates
    .map((gate) => `| ${escapeTable(gate.label)} | ${gate.passed ? "Pass" : "Block"} | ${escapeTable(gate.detail)} |`)
    .join("\n");
  const toolRows = report.tools
    .map((tool) =>
      [
        escapeTable(tool.toolName),
        escapeTable(tool.stage),
        escapeTable(tool.riskLevel),
        escapeTable(tool.requiredEvidence),
        tool.done ? "Done" : "Pending",
        escapeTable(tool.latestEvidenceId ?? "-"),
        escapeTable(tool.documentNumber ?? "-"),
        escapeTable(tool.evidenceActor ?? "-"),
        escapeTable(tool.nextAction)
      ].join(" | ")
    )
    .map((row) => `| ${row} |`)
    .join("\n");
  const boundaryItems = report.safetyBoundaries.map((item) => `- ${escapeMarkdown(item)}`).join("\n");

  return [
    "# Phase 4 SAP DEV/Sandbox Handoff Report",
    "",
    `Generated at: ${escapeMarkdown(report.generatedAt)}`,
    "",
    "## Status",
    "",
    `- Phase: ${escapeMarkdown(report.phase)}`,
    `- Handoff status: ${escapeMarkdown(report.handoffStatus)}`,
    `- SAP target: ${escapeMarkdown(report.system.displayName)} / Client ${escapeMarkdown(report.system.client)} / ${escapeMarkdown(report.system.environment)}`,
    `- Evidence store: ${escapeMarkdown(report.evidenceStore.driver)} (${report.evidenceStore.persistent ? "persistent" : "not persistent"})`,
    `- Evidence store reachable: ${report.evidenceStore.reachable ? "yes" : "no"}`,
    `- Evidence schema ready: ${report.evidenceStore.schemaReady ? "yes" : "no"}`,
    `- Completed Tools: ${report.readiness.completedTools}/${report.readiness.totalTools}`,
    "",
    "## Sign-off Gates",
    "",
    "| Gate | Result | Detail |",
    "| --- | --- | --- |",
    gateRows,
    "",
    "## Business Tool Evidence",
    "",
    "| Business Tool | Stage | Risk | Required Evidence | Status | Evidence Id | Business Document | Actor | Next Action |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    toolRows,
    "",
    "## Safety Boundaries",
    "",
    boundaryItems,
    "",
    "## Next Action",
    "",
    escapeMarkdown(report.nextAction),
    ""
  ].join("\n");
}

function escapeMarkdown(value: string) {
  return value.replace(/[<>]/g, "");
}

function escapeTable(value: string) {
  return escapeMarkdown(value).replace(/\|/g, "\\|").replace(/\n/g, " ");
}
