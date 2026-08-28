import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { AgentKey, SapActionResult, ToolCheckResult, ToolContext } from "@sap-agents/shared";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { createBusinessToolRegistry } from "../platform/tools/business-tool-registry.js";
import { createSapExecutorFromSystem } from "./sap-executor.factory.js";
import { getSapToolMapping } from "./sap-tool-mapping.js";
import { SAP_TOOL_SMOKE_EVIDENCE_STORE } from "./sap-tool-smoke-evidence-store.provider.js";
import type { SafeSapActionResult, SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";
import { sapBusinessTools } from "./sap-tools.registry.js";

type SapToolSmokeInput = {
  agentKey: AgentKey;
  toolName: string;
  input?: Record<string, unknown>;
  actor?: string;
};

type SapToolSmokeOption = {
  agentKey: AgentKey;
  toolName: string;
  label: string;
  validationOrder: number;
  description: string;
  riskLevel: string;
  stage: string;
  sapIntent: string;
  commitRequired: boolean;
  realModeAllowed: boolean;
  input: Record<string, unknown>;
};

const registry = createBusinessToolRegistry(sapBusinessTools);

const smokeInputExamples: Record<string, { label: string; validationOrder: number; input: Record<string, unknown> }> = {
  query_payment_status: {
    label: "查询付款建议状态",
    validationOrder: 1,
    input: {
      vendor: "100012",
      proposalId: "PAY-PROP-2026-0001"
    }
  },
  simulate_goods_receipt: {
    label: "模拟收货校验",
    validationOrder: 2,
    input: {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    }
  }
};

@Injectable()
export class SapToolSmokeService {
  constructor(
    @Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService,
    @Inject(SAP_TOOL_SMOKE_EVIDENCE_STORE) private readonly evidenceStore: SapToolSmokeEvidenceStore
  ) {}

  async run(request: SapToolSmokeInput): Promise<SapToolSmokeEvidence> {
    const tool = registry.get(request.agentKey, request.toolName);
    if (!tool) {
      throw new BadRequestException(`Unknown Business Tool: ${request.agentKey}/${request.toolName}`);
    }

    const summary = this.platformConfig.getSummary();
    const sapExecutor = createSapExecutorFromSystem(summary.sapSystem);
    const actor = request.actor || "corp\\platform.admin";
    const evidenceId = createEvidenceId();
    const ctx: ToolContext = {
      processId: evidenceId,
      domainAccount: actor,
      sapSystemId: summary.sapSystem.systemKey,
      sapClient: summary.sapSystem.client,
      sapSystem: summary.sapSystem,
      llmProvider: summary.llmProvider,
      mockMode: summary.mockMode,
      writeEnabled: summary.sapSystem.writeEnabled,
      paymentExecutionEnabled: summary.sapSystem.paymentExecutionEnabled,
      sapExecutor,
      dryRun: true
    };

    const input = request.input ?? {};
    const startedAt = Date.now();
    const check = await tool.check(input, ctx);
    const mapping = getSapToolMapping(tool.name);
    this.assertSmokeAllowed(tool.name, tool.riskLevel, tool.defaultExecution, check, summary.sapSystem.useMockTools, Boolean(sapExecutor));

    const result = await tool.execute(input, ctx);

    const evidence = {
      evidenceId,
      agentKey: request.agentKey,
      toolName: tool.name,
      actor,
      inputSummary: summarizeInput(input),
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      check: sanitizeToolCheck(check),
      result: sanitizeSapActionResult(result),
      execution: {
        mode: getExecutionMode(result, summary.sapSystem.useMockTools),
        sapSystemKey: summary.sapSystem.systemKey,
        sapClient: summary.sapSystem.client,
        executorReady: Boolean(sapExecutor),
        sapIntent: mapping.intent,
        commitRequired: mapping.commit,
        realModeAllowed: mapping.intent === "read"
      },
      durationMs: Math.max(0, Date.now() - startedAt),
      createdAt: new Date().toISOString()
    };

    return this.evidenceStore.save(evidence);
  }

  listHistory() {
    return this.evidenceStore.list();
  }

  async getEvidence(evidenceId: string) {
    const evidence = await this.evidenceStore.get(evidenceId);
    if (!evidence) {
      throw new NotFoundException(`SAP Tool smoke evidence not found: ${evidenceId}`);
    }
    return evidence;
  }

  listOptions(): SapToolSmokeOption[] {
    return registry
      .list("procure-flow")
      .filter((tool) => tool.riskLevel !== "high" && tool.defaultExecution !== "confirm" && smokeInputExamples[tool.name])
      .map((tool) => {
        const example = smokeInputExamples[tool.name];
        const mapping = getSapToolMapping(tool.name);
        return {
          agentKey: tool.agentKey,
          toolName: tool.name,
          label: example.label,
          validationOrder: example.validationOrder,
          description: tool.description,
          riskLevel: tool.riskLevel,
          stage: tool.stage,
          sapIntent: mapping.intent,
          commitRequired: mapping.commit,
          realModeAllowed: mapping.intent === "read",
          input: example.input
        };
      })
      .sort((a, b) => a.validationOrder - b.validationOrder);
  }

  private assertSmokeAllowed(
    toolName: string,
    riskLevel: string,
    defaultExecution: string,
    check: ToolCheckResult,
    useMockTools: boolean,
    executorReady: boolean
  ) {
    if (!smokeInputExamples[toolName]) {
      throw new ForbiddenException("SAP Tool smoke execution only allows approved smoke scenarios");
    }

    const mapping = getSapToolMapping(toolName);
    if (!useMockTools && mapping.intent !== "read") {
      throw new ForbiddenException("Real SAP Tool smoke execution is limited to read-only business tools");
    }

    if (!useMockTools && !executorReady) {
      throw new ForbiddenException("Real SAP Tool smoke execution requires a ready SAP executor preflight");
    }

    if (riskLevel === "high" || defaultExecution === "confirm" || check.requiresConfirmation) {
      throw new ForbiddenException("SAP Tool smoke execution only allows low/medium risk tools that do not require confirmation");
    }
  }
}

function getExecutionMode(result: SapActionResult, useMockTools: boolean) {
  const raw = toRecord(result.raw);
  const executionMode = raw.executionMode;
  if (typeof executionMode === "string") return executionMode;
  return useMockTools ? "mock" : "real-ready";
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

function sanitizeToolCheck(check: ToolCheckResult): ToolCheckResult {
  return {
    ...check,
    preview: summarizeInput(check.preview).fields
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

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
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

function isSensitiveKey(key: string) {
  return /(password|api.?key|token|authorization|secret|credential|certificate|private.?key)/i.test(key);
}

function isUnsafeValue(value: unknown) {
  if (typeof value !== "string") return false;
  return /BAPI_|RFC_|\/sap\/bc\/soap\/rfc|Bearer\s+/i.test(value);
}

function createEvidenceId() {
  return `SMOKE-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
