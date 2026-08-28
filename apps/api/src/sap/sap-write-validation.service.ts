import { BadRequestException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { AgentKey, SapActionResult, ToolContext } from "@sap-agents/shared";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { createBusinessToolRegistry } from "../platform/tools/business-tool-registry.js";
import { createSapExecutorFromSystem } from "./sap-executor.factory.js";
import { getSapToolMapping } from "./sap-tool-mapping.js";
import { SAP_TOOL_SMOKE_EVIDENCE_STORE } from "./sap-tool-smoke-evidence-store.provider.js";
import type { SafeSapActionResult, SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";
import { sapBusinessTools } from "./sap-tools.registry.js";

type SapWriteValidationInput = {
  agentKey: AgentKey;
  toolName: string;
  input?: Record<string, unknown>;
  actor?: string;
  acknowledgement?: string;
  comment?: string;
};

const registry = createBusinessToolRegistry(sapBusinessTools);
const requiredAcknowledgement = "DEV_SANDBOX_WRITE_VALIDATION";

@Injectable()
export class SapWriteValidationService {
  constructor(
    @Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService,
    @Inject(SAP_TOOL_SMOKE_EVIDENCE_STORE) private readonly evidenceStore: SapToolSmokeEvidenceStore
  ) {}

  async run(request: SapWriteValidationInput): Promise<SapToolSmokeEvidence> {
    if (request.acknowledgement !== requiredAcknowledgement) {
      throw new BadRequestException("Explicit DEV/Sandbox write validation acknowledgement is required.");
    }

    const tool = registry.get(request.agentKey, request.toolName);
    if (!tool) {
      throw new BadRequestException(`Unknown Business Tool: ${request.agentKey}/${request.toolName}`);
    }

    const mapping = getSapToolMapping(tool.name);
    if (mapping.intent !== "write") {
      throw new BadRequestException("SAP write validation only accepts write-intent Business Tools.");
    }
    if (mapping.allowsDirectPaymentExecution) {
      throw new ForbiddenException("Direct payment execution is not allowed in the MVP.");
    }

    const summary = this.platformConfig.getSummary();
    const sapSystem = summary.sapSystem;
    const sapExecutor = createSapExecutorFromSystem(sapSystem);
    this.assertRealWriteAllowed({
      environment: sapSystem.environment,
      useMockTools: sapSystem.useMockTools,
      writeEnabled: sapSystem.writeEnabled,
      paymentExecutionEnabled: sapSystem.paymentExecutionEnabled,
      executorReady: Boolean(sapExecutor),
      functionAllowed: isFunctionAllowed(sapSystem.allowedBapis, mapping.functionName)
    });

    const actor = request.actor || "corp\\platform.admin";
    const evidenceId = createWriteEvidenceId();
    const input = request.input ?? {};
    const ctx: ToolContext = {
      processId: evidenceId,
      domainAccount: actor,
      sapSystemId: sapSystem.systemKey,
      sapClient: sapSystem.client,
      sapSystem,
      llmProvider: summary.llmProvider,
      mockMode: false,
      writeEnabled: sapSystem.writeEnabled,
      paymentExecutionEnabled: sapSystem.paymentExecutionEnabled,
      sapExecutor,
      dryRun: false
    };

    const startedAt = Date.now();
    const check = await tool.check(input, ctx);
    if (!check.ready) {
      throw new BadRequestException(`Business Tool input is not ready: ${check.missingFields.join(", ")}`);
    }

    const result = await tool.execute(input, ctx);
    const evidence: SapToolSmokeEvidence = {
      evidenceId,
      agentKey: request.agentKey,
      toolName: tool.name,
      actor,
      inputSummary: summarizeInput(input),
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      check,
      result: sanitizeSapActionResult(result),
      execution: {
        mode: "real-write-ready",
        sapSystemKey: sapSystem.systemKey,
        sapClient: sapSystem.client,
        executorReady: Boolean(sapExecutor),
        sapIntent: "write",
        commitRequired: mapping.commit,
        realModeAllowed: true
      },
      durationMs: Math.max(0, Date.now() - startedAt),
      createdAt: new Date().toISOString()
    };

    return this.evidenceStore.save(evidence);
  }

  private assertRealWriteAllowed(input: {
    environment: string;
    useMockTools: boolean;
    writeEnabled: boolean;
    paymentExecutionEnabled: boolean;
    executorReady: boolean;
    functionAllowed: boolean;
  }) {
    if (input.environment === "production") {
      throw new ForbiddenException("Production SAP write validation is disabled in the MVP.");
    }
    if (input.useMockTools) {
      throw new ForbiddenException("Active SAP system is still in mock mode.");
    }
    if (!input.writeEnabled) {
      throw new ForbiddenException("SAP write execution is disabled for the active system.");
    }
    if (input.paymentExecutionEnabled) {
      throw new ForbiddenException("Real payment execution must remain disabled for write validation.");
    }
    if (!input.executorReady) {
      throw new ForbiddenException("SAP executor is not ready for write validation.");
    }
    if (!input.functionAllowed) {
      throw new ForbiddenException("Mapped business capability is not in the active system allowlist.");
    }
  }
}

function sanitizeSapActionResult(result: SapActionResult): SafeSapActionResult {
  return {
    success: result.success,
    businessObjectType: result.businessObjectType,
    documentNumber: result.documentNumber,
    documentYear: result.documentYear,
    messages: result.messages,
    raw: sanitizeRawMetadata(result.raw)
  };
}

function sanitizeRawMetadata(raw: unknown) {
  const record = toRecord(raw);
  return {
    executionMode: record.executionMode,
    sapSystemKey: record.sapSystemKey,
    sapClient: record.sapClient,
    writeEnabled: record.writeEnabled,
    paymentExecutionEnabled: record.paymentExecutionEnabled,
    mockMode: record.mockMode,
    commitRequired: record.commitRequired,
    directPaymentExecutionAllowed: record.directPaymentExecutionAllowed
  };
}

function summarizeInput(input: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  let redactedFieldCount = 0;

  for (const [key, value] of Object.entries(input)) {
    if (isSensitiveKey(key) || isUnsafeValue(value)) {
      redactedFieldCount += 1;
      continue;
    }
    fields[key] = value;
  }

  return { fields, redactedFieldCount };
}

function isFunctionAllowed(allowedBapis: string[] | undefined, functionName: string) {
  return Boolean(allowedBapis?.some((item) => item.toUpperCase() === functionName.toUpperCase()));
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function isSensitiveKey(key: string) {
  return /(password|api.?key|token|authorization|secret|credential|certificate|private.?key)/i.test(key);
}

function isUnsafeValue(value: unknown) {
  if (typeof value !== "string") return false;
  return /BAPI_|RFC_|\/sap\/bc\/soap\/rfc|Bearer\s+/i.test(value);
}

function createWriteEvidenceId() {
  return `WRITE-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
