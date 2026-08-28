import { BadRequestException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { AgentKey, SapActionResult } from "@sap-agents/shared";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { createBusinessToolRegistry } from "../platform/tools/business-tool-registry.js";
import { getSapToolMapping } from "./sap-tool-mapping.js";
import { SAP_TOOL_SMOKE_EVIDENCE_STORE } from "./sap-tool-smoke-evidence-store.provider.js";
import type { SafeSapActionResult, SapToolSmokeEvidence, SapToolSmokeEvidenceStore } from "./sap-tool-smoke-evidence.store.js";
import { sapBusinessTools } from "./sap-tools.registry.js";

type EvidenceType = "read-smoke" | "simulation-smoke" | "write-validation";

export type SapPhase4EvidenceImportInput = {
  agentKey: AgentKey;
  toolName: string;
  evidenceType: EvidenceType;
  documentNumber?: string;
  documentYear?: string;
  message: string;
  reviewedBy: string;
  inputSummary?: Record<string, unknown>;
  notes?: string;
};

export type SapPhase4EvidenceImportBatchInput = {
  items: SapPhase4EvidenceImportInput[];
};

const registry = createBusinessToolRegistry(sapBusinessTools);

@Injectable()
export class SapPhase4EvidenceImportService {
  constructor(
    @Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService,
    @Inject(SAP_TOOL_SMOKE_EVIDENCE_STORE) private readonly evidenceStore: SapToolSmokeEvidenceStore
  ) {}

  async importEvidence(input: SapPhase4EvidenceImportInput, actor?: string): Promise<SapToolSmokeEvidence> {
    const evidence = this.createEvidence(input, actor);
    return this.evidenceStore.save(evidence);
  }

  async importBatch(input: SapPhase4EvidenceImportBatchInput, actor?: string) {
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new BadRequestException("Evidence batch must contain at least one item.");
    }
    if (input.items.length > sapBusinessTools.length) {
      throw new BadRequestException("Evidence batch is larger than the first-version Business Tool set.");
    }

    const evidence = input.items.map((item) => this.createEvidence(item, actor));
    const saved: SapToolSmokeEvidence[] = [];
    for (const item of evidence) {
      saved.push(await this.evidenceStore.save(item));
    }

    return {
      imported: saved,
      count: saved.length
    };
  }

  private createEvidence(input: SapPhase4EvidenceImportInput, actor?: string): SapToolSmokeEvidence {
    const tool = registry.get(input.agentKey, input.toolName);
    if (!tool) {
      throw new BadRequestException(`Unknown Business Tool: ${input.agentKey}/${input.toolName}`);
    }

    const summary = this.platformConfig.getSummary();
    if (summary.sapSystem.environment === "production") {
      throw new ForbiddenException("Phase 4 evidence import is limited to DEV/Sandbox and cannot be recorded against production.");
    }

    rejectUnsafeText(input.message, "message");
    rejectUnsafeText(input.notes, "notes");
    rejectUnsafeText(input.reviewedBy, "reviewedBy");
    rejectUnsafeText(input.documentNumber, "documentNumber");
    rejectTemplateOnlyInput(input.inputSummary);
    assertEvidenceType(input.evidenceType, input.toolName);

    const mapping = getSapToolMapping(tool.name);
    const fields = summarizeInput(input.inputSummary ?? {});
    return {
      evidenceId: createImportEvidenceId(),
      agentKey: input.agentKey,
      toolName: tool.name,
      actor: actor || input.reviewedBy || "corp\\platform.admin",
      inputSummary: fields,
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      check: {
        ready: true,
        missingFields: [],
        warnings: input.notes ? [`Reviewed note: ${input.notes}`] : [],
        requiresConfirmation: tool.defaultExecution === "confirm" || tool.riskLevel === "high",
        confirmationReason:
          tool.defaultExecution === "confirm" || tool.riskLevel === "high"
            ? "Reviewed DEV/Sandbox evidence for high-impact Business Tool."
            : undefined,
        preview: fields.fields
      },
      result: sanitizeSapActionResult({
        success: true,
        businessObjectType: getBusinessObjectType(tool.stage),
        documentNumber: input.documentNumber,
        documentYear: input.documentYear,
        messages: [
          {
            type: "S",
            id: "ZAGENT",
            number: "200",
            message: input.message
          }
        ],
        raw: {
          importedEvidence: true,
          reviewedBy: input.reviewedBy,
          evidenceType: input.evidenceType,
          sapSystemKey: summary.sapSystem.systemKey,
          sapClient: summary.sapSystem.client
        }
      }),
      execution: {
        mode: mapping.intent === "read" ? "real-read-ready" : "real-write-ready",
        sapSystemKey: summary.sapSystem.systemKey,
        sapClient: summary.sapSystem.client,
        executorReady: true,
        sapIntent: mapping.intent,
        commitRequired: mapping.commit,
        realModeAllowed: true
      },
      durationMs: 0,
      createdAt: new Date().toISOString()
    };
  }
}

function assertEvidenceType(evidenceType: EvidenceType, toolName: string) {
  const mapping = getSapToolMapping(toolName);
  const expected: EvidenceType = toolName === "simulate_goods_receipt" ? "simulation-smoke" : mapping.intent === "read" ? "read-smoke" : "write-validation";
  if (evidenceType !== expected) {
    throw new BadRequestException(`Evidence type mismatch for ${toolName}. Expected ${expected}.`);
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
    importedEvidence: record.importedEvidence,
    reviewedBy: record.reviewedBy,
    evidenceType: record.evidenceType,
    sapSystemKey: record.sapSystemKey,
    sapClient: record.sapClient
  };
}

function summarizeInput(input: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  let redactedFieldCount = 0;

  for (const [key, value] of Object.entries(input)) {
    if (isSensitiveKey(key)) {
      redactedFieldCount += 1;
      continue;
    }
    if (isUnsafeValue(value)) {
      throw new BadRequestException(`Unsafe SAP selector or secret-like value is not allowed in inputSummary.${key}.`);
    }
    fields[key] = value;
  }

  return { fields, redactedFieldCount };
}

function rejectUnsafeText(value: unknown, fieldName: string) {
  if (value === undefined || value === null) return;
  if (typeof value !== "string") {
    throw new BadRequestException(`${fieldName} must be a string.`);
  }
  if (isUnsafeValue(value) || isSensitiveLiteral(value)) {
    throw new BadRequestException(`${fieldName} contains unsafe SAP selector or secret-like content.`);
  }
}

function rejectTemplateOnlyInput(input: Record<string, unknown> | undefined) {
  if (input?.templateOnly === true) {
    throw new BadRequestException("Generated Phase 4 evidence templates must be reviewed and have templateOnly removed before import.");
  }
}

function isSensitiveKey(key: string) {
  return /(password|api.?key|token|authorization|secret|credential|certificate|private.?key)/i.test(key);
}

function isUnsafeValue(value: unknown) {
  if (typeof value !== "string") return false;
  return /BAPI_|RFC_|\/sap\/bc\/soap\/rfc|Bearer\s+/i.test(value);
}

function isSensitiveLiteral(value: string) {
  return /(password\s*=|api.?key\s*=|token\s*=|authorization\s*:)/i.test(value);
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function getBusinessObjectType(stage: string): SapActionResult["businessObjectType"] {
  if (stage === "IV") return "INVOICE";
  if (stage === "PAYMENT") return "PAYMENT";
  if (stage === "GR") return "GR";
  if (stage === "PO") return "PO";
  return "PR";
}

function createImportEvidenceId() {
  return `IMPORT-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
