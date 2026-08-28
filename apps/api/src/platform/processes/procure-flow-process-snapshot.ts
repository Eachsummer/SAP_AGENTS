import {
  procureFlowProcessSchema,
  type ProcureFlowProcess,
  type ProcureFlowStageName
} from "@sap-agents/shared";
import type { StoredAgentProcess } from "./agent-process.store.js";

const stages: ProcureFlowStageName[] = ["PR", "PO", "GR", "IV", "PAYMENT"];

export function normalizeProcureFlowProcessSnapshot(value: unknown): ProcureFlowProcess {
  if (!isRecord(value)) throw new Error("Stored ProcureFlow snapshot must be an object");

  const normalizedStages = normalizeStages(value.stages);
  const currentStage = typeof value.currentStage === "string" ? value.currentStage : "";
  const currentInputVersion = isRecord(normalizedStages) && isRecord(normalizedStages[currentStage])
    ? normalizedStages[currentStage].inputVersion
    : 0;
  const normalized = {
    ...value,
    revision: value.revision === undefined ? 0 : value.revision,
    overallStatus:
      value.overallStatus === undefined
        ? deriveOverallStatus(value, normalizedStages)
        : value.overallStatus,
    stages: normalizedStages,
    conversationMessages: value.conversationMessages === undefined ? [] : value.conversationMessages,
    pendingConfirmation: normalizeConfirmation(value.pendingConfirmation, currentInputVersion)
  };

  if (value.pendingConfirmation === undefined) delete normalized.pendingConfirmation;
  return procureFlowProcessSchema.parse(normalized);
}

export function normalizeStoredProcessSnapshot<Process extends StoredAgentProcess>(value: Process): Process {
  if (value.agentKey !== "procure-flow") return value;
  return normalizeProcureFlowProcessSnapshot(value) as unknown as Process;
}

function normalizeStages(value: unknown) {
  if (!isRecord(value)) return value;
  const normalized: Record<string, unknown> = { ...value };
  for (const stageName of stages) {
    const stage = value[stageName];
    if (!isRecord(stage)) continue;
    const inputVersion = stage.inputVersion === undefined ? 0 : stage.inputVersion;
    normalized[stageName] = {
      ...stage,
      inputVersion,
      confirmation: normalizeConfirmation(stage.confirmation, inputVersion)
    };
  }
  return normalized;
}

function normalizeConfirmation(value: unknown, inputVersion: unknown) {
  if (!isRecord(value)) return value;
  return {
    ...value,
    previewVersion: value.previewVersion === undefined ? inputVersion : value.previewVersion
  };
}

function deriveOverallStatus(process: Record<string, unknown>, normalizedStages: unknown) {
  const currentStatus = process.currentStatus;
  const currentStage = typeof process.currentStage === "string" ? process.currentStage : "";
  const stage = isRecord(normalizedStages) && isRecord(normalizedStages[currentStage])
    ? normalizedStages[currentStage]
    : undefined;

  if (currentStatus === "Error") return "Error";
  if (currentStatus === "WaitingUser") {
    return isRecord(stage?.confirmation) && stage.confirmation.status === "pending"
      ? "NeedsConfirmation"
      : "NeedsInput";
  }
  if (currentStatus === "Collecting") {
    const missingFields = Array.isArray(stage?.missingFields) ? stage.missingFields : [];
    return missingFields.length > 0 || typeof process.pendingQuestion === "string"
      ? "NeedsInput"
      : "Draft";
  }
  if (currentStatus === "Done") return currentStage === "PAYMENT" ? "Completed" : "InProgress";
  return "InProgress";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
