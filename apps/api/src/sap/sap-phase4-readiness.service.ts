import { Inject, Injectable } from "@nestjs/common";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { getSapToolMapping } from "./sap-tool-mapping.js";
import { SAP_TOOL_SMOKE_EVIDENCE_STORE } from "./sap-tool-smoke-evidence-store.provider.js";
import type { SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";
import { sapBusinessTools } from "./sap-tools.registry.js";

type RequiredEvidence = "read-smoke" | "simulation-smoke" | "write-validation";

@Injectable()
export class SapPhase4ReadinessService {
  constructor(
    @Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService,
    @Inject(SAP_TOOL_SMOKE_EVIDENCE_STORE) private readonly evidenceStore: SapToolSmokeEvidenceStore
  ) {}

  async get() {
    const summary = this.platformConfig.getSummary();
    const evidence = await this.evidenceStore.list();
    const activeSapSystem = summary.sapSystem;
    const evidenceStore = this.evidenceStore.getInfo?.() ?? {
      driver: "memory" as const,
      persistent: false,
      warning: "Phase 4 evidence store does not expose persistence info."
    };
    const tools = sapBusinessTools.map((tool) => {
      const mapping = getSapToolMapping(tool.name);
      const requiredEvidence = getRequiredEvidence(tool.name, mapping.intent);
      const latestEvidence = findLatestEvidence(evidence, tool.name, activeSapSystem.systemKey, activeSapSystem.client);
      const smokeValidated = Boolean(
        latestEvidence?.result.success && latestEvidence.execution.sapIntent === "read" && latestEvidence.execution.mode === "real-read-ready"
      );
      const writeValidated = Boolean(
        latestEvidence?.result.success && latestEvidence.execution.sapIntent === "write" && latestEvidence.execution.mode === "real-write-ready"
      );
      const writePreflightReady = mapping.intent === "write" && isWritePreflightReady(summary.sapSystem, mapping.functionName);
      const done =
        requiredEvidence === "read-smoke" || requiredEvidence === "simulation-smoke"
          ? smokeValidated
          : writeValidated;

      return {
        agentKey: tool.agentKey,
        toolName: tool.name,
        stage: tool.stage,
        riskLevel: tool.riskLevel,
        requiredEvidence,
        ioTestReady: true,
        smokeValidated,
        writePreflightReady,
        writeValidated,
        done,
        latestEvidenceId: latestEvidence?.evidenceId,
        nextAction: getNextAction(requiredEvidence, smokeValidated, writePreflightReady, writeValidated)
      };
    });
    const blockers = tools.filter((tool) => !tool.done).map((tool) => `${tool.toolName}: ${tool.nextAction}`);

    return {
      phase: "Phase 4",
      systemKey: summary.sapSystem.systemKey,
      displayName: summary.sapSystem.displayName,
      client: summary.sapSystem.client,
      environment: summary.sapSystem.environment,
      evidenceStore,
      completed: blockers.length === 0,
      tools,
      blockers,
      nextAction:
        blockers.length === 0 && evidenceStore.persistent
          ? "Phase 4 SAP DEV/Sandbox evidence is complete for the MVP Tool set."
          : blockers.length === 0
            ? "Phase 4 Tool evidence is complete in the current runtime, but enable Prisma evidence storage for durable DEV/Sandbox handoff."
            : "Continue collecting DEV/Sandbox evidence for the listed Business Tools."
    };
  }
}

function getRequiredEvidence(toolName: string, intent: "read" | "write"): RequiredEvidence {
  if (toolName === "simulate_goods_receipt") return "simulation-smoke";
  return intent === "read" ? "read-smoke" : "write-validation";
}

function findLatestEvidence(evidence: SapToolSmokeEvidence[], toolName: string, systemKey: string, client: string) {
  return evidence
    .filter((item) => item.toolName === toolName && item.execution.sapSystemKey === systemKey && item.execution.sapClient === client)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

function isWritePreflightReady(
  sapSystem: ReturnType<PlatformConfigService["getSummary"]>["sapSystem"],
  functionName: string
) {
  if (sapSystem.environment === "production") return false;
  if (sapSystem.useMockTools || !sapSystem.writeEnabled || sapSystem.paymentExecutionEnabled) return false;
  return Boolean(sapSystem.allowedBapis?.some((item) => item.toUpperCase() === functionName.toUpperCase()));
}

function getNextAction(
  requiredEvidence: RequiredEvidence,
  smokeValidated: boolean,
  writePreflightReady: boolean,
  writeValidated: boolean
) {
  if ((requiredEvidence === "read-smoke" || requiredEvidence === "simulation-smoke") && !smokeValidated) {
    return "Run approved real read/simulation Tool smoke in DEV/Sandbox.";
  }
  if (requiredEvidence === "write-validation" && !writePreflightReady) {
    return "Pass write preflight for this Business Tool in DEV/Sandbox.";
  }
  if (requiredEvidence === "write-validation" && !writeValidated) {
    return "Run controlled write validation with explicit acknowledgement.";
  }
  return "Evidence complete.";
}
