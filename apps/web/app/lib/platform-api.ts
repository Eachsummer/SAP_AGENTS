import {
  agentConversationMessageSchema,
  pendingProcessTaskSchema,
  platformSessionSchema,
  procureFlowProcessSchema,
  type AgentConversationMessage,
  type ProcureFlowProcess,
  type ProcureFlowStageName
} from "@sap-agents/shared";
import type {
  LlmProviderConfigSummary,
  PlatformCapabilitiesSummary,
  PlatformConfigSummary,
  PlatformSession,
  PlatformUser,
  SapActionResult,
  SapSystemConfigSummary
} from "@sap-agents/shared";
import { getStoredSession } from "./auth-client";

const storageKeyPrefix = "sap-agent-platform.processes";
const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

type BrowserLocation = Pick<Location, "protocol" | "hostname">;

export function resolveApiBaseUrl(baseUrl: string, browserLocation?: BrowserLocation) {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, "");
  if (!browserLocation || normalizedBaseUrl.startsWith("/")) return normalizedBaseUrl;
  try {
    const apiUrl = new URL(normalizedBaseUrl);
    const apiUsesLoopback = apiUrl.hostname === "localhost" || apiUrl.hostname === "127.0.0.1";
    const portalUsesLoopback = browserLocation.hostname === "localhost" || browserLocation.hostname === "127.0.0.1";
    if (apiUsesLoopback && !portalUsesLoopback) {
      apiUrl.hostname = browserLocation.hostname;
      apiUrl.protocol = browserLocation.protocol;
    }
    return apiUrl.toString().replace(/\/+$/, "");
  } catch {
    return normalizedBaseUrl;
  }
}

function getApiBaseUrl() {
  return resolveApiBaseUrl(configuredApiBaseUrl, typeof window === "undefined" ? undefined : window.location);
}

type CreateProcessInput = {
  message: string;
  initialStage?: ProcureFlowStageName;
};

export type ConfirmationRequest = {
  stage: ProcureFlowStageName;
  previewVersion: number;
  idempotencyKey: string;
  comment?: string;
};

type Schema<T> = { parse(value: unknown): T };

export class PlatformApiError extends Error {
  readonly status: number | null;
  readonly body: unknown;
  readonly network: boolean;

  constructor(message: string, options: { status?: number | null; body?: unknown; network?: boolean } = {}) {
    super(message);
    this.name = "PlatformApiError";
    this.status = options.status ?? null;
    this.body = options.body;
    this.network = options.network ?? false;
  }
}

export function describePlatformApiError(error: unknown, action: string) {
  if (!(error instanceof PlatformApiError)) {
    return `${action}失败，平台未改变当前流程状态。`;
  }
  if (error.network) {
    return `${action}失败：无法连接平台服务，请检查网络后重试。`;
  }
  switch (error.status) {
    case 401:
      return `${action}失败：登录已失效，请重新登录。`;
    case 403:
      return `${action}失败：当前账号没有执行该操作的权限。`;
    case 404:
      return `${action}失败：流程不存在或已不可访问。`;
    case 409:
      return `${action}失败：流程状态已变化，请刷新后重新操作。`;
    case 422:
      return `${action}失败：业务字段未通过校验，请修正后重试。`;
    default:
      return `${action}失败：平台返回${error.status ?? "无效"}响应，当前流程状态未改变。`;
  }
}

export async function createProcureFlowProcess(input: CreateProcessInput) {
  const domainAccount = requireAuthenticatedAccount();
  const process = await callApi("/agent-processes", {
      method: "POST",
      body: JSON.stringify({
        agentKey: "procure-flow",
        message: input.message,
        requester: { domainAccount },
        initialStage: input.initialStage ?? "PR"
      })
    }, procureFlowProcessSchema);
  return persistOwnedProcess(process, domainAccount);
}

export async function listProcesses() {
  const domainAccount = requireAuthenticatedAccount();
  const processes = await callApi(
    "/agent-processes",
    { method: "GET" },
    procureFlowProcessSchema.array()
  );
  const ownedProcesses = processes.filter((process) => process.requester.domainAccount === domainAccount);
  saveLocalProcesses(ownedProcesses, domainAccount);
  return ownedProcesses;
}

export async function getProcess(id: string) {
  const domainAccount = requireAuthenticatedAccount();
  const process = await callApi(
    `/agent-processes/${id}`,
    { method: "GET" },
    procureFlowProcessSchema
  );
  return persistOwnedProcess(process, domainAccount);
}

export async function advanceProcess(id: string) {
  const domainAccount = requireAuthenticatedAccount();
  const process = await callApi(
    `/agent-processes/${id}/advance`,
    { method: "POST" },
    procureFlowProcessSchema
  );
  return persistOwnedProcess(process, domainAccount);
}

export async function confirmProcess(id: string, request: ConfirmationRequest) {
  const confirmedBy = requireAuthenticatedAccount();
  const process = await callApi(
    `/agent-processes/${id}/confirm`,
    {
      method: "POST",
      body: JSON.stringify({ ...request, confirmedBy })
    },
    procureFlowProcessSchema
  );
  return persistOwnedProcess(process, confirmedBy);
}

export function createConfirmationRequest(
  process: ProcureFlowProcess,
  options: { comment?: string; idempotencyKey?: string } = {}
): ConfirmationRequest {
  const stage = process.stages[process.currentStage];
  const previewVersion = stage?.confirmation?.previewVersion;
  if (process.currentStatus !== "WaitingUser" || stage?.confirmation?.status !== "pending" || previewVersion === undefined) {
    throw new Error(`Process ${process.id} has no pending confirmation preview`);
  }
  return {
    stage: process.currentStage,
    previewVersion,
    idempotencyKey: options.idempotencyKey ?? createOperationId(process.id, process.currentStage, previewVersion),
    ...(options.comment === undefined ? {} : { comment: options.comment })
  };
}

export async function updateStageInput(
  id: string,
  stage: ProcureFlowStageName,
  fields: Record<string, unknown>,
  expectedVersion: number
) {
  const domainAccount = requireAuthenticatedAccount();
  const process = await callApi(
    `/agent-processes/${id}/stages/${stage}/input`,
    {
      method: "PATCH",
      body: JSON.stringify({ fields, updatedBy: domainAccount, expectedVersion })
    },
    procureFlowProcessSchema
  );
  return persistOwnedProcess(process, domainAccount);
}

export async function checkProcess(id: string) {
  const domainAccount = requireAuthenticatedAccount();
  const process = await callApi(
    `/agent-processes/${id}/check`,
    { method: "POST", body: JSON.stringify({ checkedBy: domainAccount }) },
    procureFlowProcessSchema
  );
  return persistOwnedProcess(process, domainAccount);
}

export async function listPendingTasks(assignee = requireAuthenticatedAccount()) {
  return callApi(
    `/agent-processes/tasks/pending?assignee=${encodeURIComponent(assignee)}`,
    { method: "GET" },
    pendingProcessTaskSchema.array()
  );
}

export async function getProcessConversation(id: string) {
  return callApi(
    `/agent-processes/${id}/conversation`,
    { method: "GET" },
    agentConversationMessageSchema.array()
  );
}

export async function appendProcessMessage(
  id: string,
  message: Omit<AgentConversationMessage, "role"> & { role: "user" }
) {
  return callApi(
    `/agent-processes/${id}/messages`,
    { method: "POST", body: JSON.stringify(message) },
    agentConversationMessageSchema.array()
  );
}

export async function getPlatformConfig() {
  return callApi<PlatformConfigSummary>("/platform-config", { method: "GET" });
}

export async function activateSapSystem(systemKey: string) {
  return callApi<PlatformConfigSummary>(`/platform-config/sap-systems/${systemKey}/activate`, { method: "POST" });
}

export async function updateSapSystemConfig(systemKey: string, patch: Partial<SapSystemConfigSummary>) {
  return callApi<PlatformConfigSummary>(`/platform-config/sap-systems/${systemKey}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
}

export async function activateLlmProvider(providerKey: string, modelName?: string) {
  return callApi<PlatformConfigSummary>(`/platform-config/llm-providers/${providerKey}/activate`, {
    method: "POST",
    body: JSON.stringify({ modelName })
  });
}

export async function updateLlmProviderConfig(providerKey: string, patch: Partial<LlmProviderConfigSummary>) {
  return callApi<PlatformConfigSummary>(`/platform-config/llm-providers/${providerKey}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
}

export async function testPlatformConnections() {
  return callApi<{
    mockMode: boolean;
    sapSystem: {
      systemKey: string;
      displayName: string;
      status: string;
      checkedAt: string;
      endpoint: string;
      client: string;
      writeEnabled: boolean;
      paymentExecutionEnabled: boolean;
      executorReady: boolean;
      executionMode: "mock" | "real-ready" | "real-missing-executor";
      credentialEnvKeys: {
        usernameKey: string;
        passwordKey: string;
      };
      message: string;
    };
    llmProvider: {
      llmProviderKey: string;
      displayName: string;
      status: string;
      checkedAt: string;
      providerType: string;
      baseUrl?: string;
      modelName: string;
      message: string;
    };
  }>("/platform-config/test-connections", { method: "POST" });
}

export async function getSapHealth() {
  return callApi<SapHealthSummary>("/sap-health", { method: "GET" });
}

export type SapHealthSummary = {
  status: "mock" | "healthy" | "blocked" | "error";
  executionMode: "mock" | "real-ready" | "real-missing-executor" | "real-error";
  systemKey: string;
  displayName: string;
  endpoint: string;
  client: string;
  mockMode: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  executorReady: boolean;
  pingExecuted: boolean;
  safeOperation: "not-executed" | "soap-rfc-ping";
  checkedAt: string;
  credentialBridge: {
    accountRefReady: boolean;
    secretRefReady: boolean;
  };
  checks: {
    key: string;
    label: string;
    passed: boolean;
    message: string;
  }[];
  message: string;
  nextAction: string;
};

export async function getSapReadPreflight(toolName = "query_payment_status") {
  return callApi<SapReadPreflight>(`/platform-config/sap-read-preflight?toolName=${encodeURIComponent(toolName)}`, { method: "GET" });
}

export type SapReadPreflight = {
  ready: boolean;
  toolName: string;
  intent: "read-only";
  executionMode: "mock" | "real-ready" | "real-missing-executor";
  systemKey: string;
  displayName: string;
  endpoint: string;
  client: string;
  credentialRef: string;
  credentialEnvKeys: {
    usernameKey: string;
    passwordKey: string;
  };
  checks: {
    key: string;
    label: string;
    passed: boolean;
    message: string;
  }[];
  nextAction: string;
};

export async function getSapWritePreflight() {
  return callApi<SapWritePreflight>("/sap-write-preflight", { method: "GET" });
}

export type SapWritePreflight = {
  systemKey: string;
  displayName: string;
  environment: string;
  client: string;
  executionMode: "mock" | "real-write-ready" | "real-write-blocked";
  executorReady: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  writeValidationReady: boolean;
  tools: {
    toolName: string;
    stage: string;
    riskLevel: string;
    defaultExecution: string;
    intent: "write";
    commitRequired: boolean;
    requiresHumanConfirmation: boolean;
    directPaymentExecutionAllowed: boolean;
    readyForRealWrite: boolean;
    blockers: string[];
  }[];
};

export async function getSapPhase4Readiness() {
  return callApi<SapPhase4Readiness>("/sap-phase4-readiness", { method: "GET" });
}

export async function getSapEvidenceStoreHealth() {
  return callApi<SapEvidenceStoreHealth>("/sap-evidence-store-health", { method: "GET" });
}

export type SapEvidenceStoreHealth = {
  status: "ready" | "degraded" | "error";
  driver: "memory" | "prisma";
  persistent: boolean;
  reachable: boolean;
  schemaReady: boolean;
  evidenceCount: number;
  handoffReady: boolean;
  checkedAt: string;
  nextAction: string;
};

export type SapPhase4Readiness = {
  phase: "Phase 4";
  systemKey: string;
  displayName: string;
  client: string;
  environment: string;
  evidenceStore: {
    driver: "memory" | "prisma";
    persistent: boolean;
    warning?: string;
  };
  completed: boolean;
  tools: {
    agentKey: string;
    toolName: string;
    stage: string;
    riskLevel: string;
    requiredEvidence: "read-smoke" | "simulation-smoke" | "write-validation";
    ioTestReady: boolean;
    smokeValidated: boolean;
    writePreflightReady: boolean;
    writeValidated: boolean;
    done: boolean;
    latestEvidenceId?: string;
    nextAction: string;
  }[];
  blockers: string[];
  nextAction: string;
};

export async function importSapPhase4Evidence(input: SapPhase4EvidenceImportInput) {
  return callApi<SapToolSmokeEvidence>("/sap-phase4-evidence/import", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function importSapPhase4EvidenceBatch(input: { items: SapPhase4EvidenceImportInput[] }) {
  return callApi<{ imported: SapToolSmokeEvidence[]; count: number }>("/sap-phase4-evidence/import-batch", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function getSapPhase4HandoffReport() {
  return callApi<SapPhase4HandoffReport>("/sap-phase4-handoff-report", { method: "GET" });
}

export async function getSapPhase4HandoffMarkdown() {
  return callApiText("/sap-phase4-handoff-report/markdown", { method: "GET" });
}

export type SapPhase4HandoffReport = {
  phase: "Phase 4";
  generatedAt: string;
  handoffStatus: "ready-for-review" | "not-ready";
  system: {
    systemKey: string;
    displayName: string;
    environment: string;
    client: string;
  };
  evidenceStore: SapPhase4Readiness["evidenceStore"] & {
    reachable: boolean;
    schemaReady: boolean;
    evidenceCount: number;
  };
  readiness: {
    completed: boolean;
    completedTools: number;
    totalTools: number;
    blockers: string[];
  };
  signOffGates: {
    key: string;
    label: string;
    passed: boolean;
    detail: string;
  }[];
  tools: {
    agentKey: string;
    toolName: string;
    stage: string;
    riskLevel: string;
    requiredEvidence: SapPhase4Readiness["tools"][number]["requiredEvidence"];
    done: boolean;
    latestEvidenceId?: string;
    documentNumber?: string;
    documentYear?: string;
    evidenceActor?: string;
    evidenceCreatedAt?: string;
    evidenceMode?: string;
    sapIntent?: "read" | "write";
    commitRequired?: boolean;
    message?: string;
    nextAction: string;
  }[];
  safetyBoundaries: string[];
  nextAction: string;
};

export type SapPhase4EvidenceImportInput = {
  agentKey: "procure-flow";
  toolName: string;
  evidenceType: "read-smoke" | "simulation-smoke" | "write-validation";
  documentNumber?: string;
  documentYear?: string;
  message: string;
  reviewedBy: string;
  inputSummary?: Record<string, unknown>;
  notes?: string;
};

export async function getPlatformCapabilities() {
  return callApi<PlatformCapabilitiesSummary>("/platform-capabilities", { method: "GET" });
}

export async function listSapToolIoTestOptions() {
  return callApi<SapToolIoTestOption[]>("/sap-tool-io-test/options", { method: "GET" });
}

export async function runSapToolIoTest(input: {
  agentKey: string;
  toolName: string;
  input?: Record<string, unknown>;
}) {
  return callApi<SapToolIoTestResult>("/sap-tool-io-test", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export type SapToolIoTestOption = {
  agentKey: "procure-flow";
  toolName: string;
  label: string;
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  intent: "read" | "write";
  commitRequired: boolean;
  requiresHumanConfirmation: boolean;
  sampleInput: Record<string, unknown>;
};

export type SapToolIoTestResult = {
  agentKey: string;
  toolName: string;
  label: string;
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  inputSummary: {
    fields: Record<string, unknown>;
    redactedFieldCount: number;
  };
  check: {
    ready: boolean;
    missingFields: string[];
    warnings: string[];
    requiresConfirmation: boolean;
    confirmationReason?: string;
    preview: Record<string, unknown>;
  };
  executed: boolean;
  result: SapActionResult | null;
  execution: {
    mode: "mock-io-test";
    sapSystemKey: string;
    sapClient: string;
    sapIntent: "read" | "write";
    commitRequired: boolean;
    requiresHumanConfirmation: boolean;
    realSapCalled: boolean;
  };
  durationMs: number;
  createdAt: string;
};

export async function listSapToolSmokeOptions() {
  return callApi<
    {
      agentKey: "procure-flow";
      toolName: string;
      label: string;
      validationOrder: number;
      description: string;
      riskLevel: "low" | "medium";
      stage: "GR" | "PAYMENT";
      sapIntent: "read" | "write";
      commitRequired: boolean;
      realModeAllowed: boolean;
      input: Record<string, unknown>;
    }[]
  >("/sap-tool-smoke/options", { method: "GET" });
}

export async function runSapToolSmoke(input: {
  agentKey: string;
  toolName: string;
  input?: Record<string, unknown>;
}) {
  return callApi<SapToolSmokeEvidence>("/sap-tool-smoke", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function runSapWriteValidation(input: {
  agentKey: string;
  toolName: string;
  input?: Record<string, unknown>;
  acknowledgement: "DEV_SANDBOX_WRITE_VALIDATION";
  comment?: string;
}) {
  return callApi<SapToolSmokeEvidence>("/sap-write-validation", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function listSapToolSmokeHistory() {
  return callApi<SapToolSmokeEvidence[]>("/sap-tool-smoke", { method: "GET" });
}

export async function getSapToolSmokeEvidence(evidenceId: string) {
  return callApi<SapToolSmokeEvidence>(`/sap-tool-smoke/${encodeURIComponent(evidenceId)}`, { method: "GET" });
}

export async function streamProcureFlowChat(
  input: {
    message: string;
    context?: Record<string, unknown>;
  },
  onChunk: (chunk: string) => void
) {
  const session = getStoredSession();
  const response = await fetch(`${getApiBaseUrl()}/llm/chat/stream`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(session
        ? {
            "x-sap-agent-role": session.user.role,
            "x-sap-agent-account": session.user.domainAccount
          }
        : {})
    },
    body: JSON.stringify(input)
  });

  if (!response.ok || !response.body) {
    throw new Error(`LLM stream unavailable: ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\n\n/);
    buffer = events.pop() ?? "";
    for (const event of events) {
      const data = event
        .split(/\n/)
        .find((line) => line.startsWith("data:"))
        ?.slice(5)
        .trim();
      if (!data || data === "{}") continue;
      try {
        const parsed = JSON.parse(data) as { text?: unknown };
        if (typeof parsed.text === "string") onChunk(parsed.text);
      } catch {
        // Ignore malformed stream fragments and keep reading.
      }
    }
  }
}

export type SapToolSmokeEvidence = {
    evidenceId: string;
    agentKey: string;
    toolName: string;
    actor: string;
    inputSummary: {
      fields: Record<string, unknown>;
      redactedFieldCount: number;
    };
    stage: string;
    riskLevel: string;
    defaultExecution: string;
    check: {
      ready: boolean;
      missingFields: string[];
      warnings: string[];
      requiresConfirmation: boolean;
      confirmationReason?: string;
      preview?: Record<string, unknown>;
    };
    result: SapActionResult;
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

export async function listPlatformUsers() {
  return callApi<PlatformUser[]>("/platform-auth/users", { method: "GET" });
}

export async function loginPlatformUser(userId: string) {
  return callApi(
    "/platform-auth/login",
    { method: "POST", body: JSON.stringify({ userId }) },
    platformSessionSchema
  );
}

export function loadLocalProcesses(domainAccount = getStoredSession()?.user.domainAccount) {
  if (typeof window === "undefined" || !domainAccount) return [];
  const storageKey = getProcessStorageKey(domainAccount);
  const raw = window.localStorage.getItem(storageKey);
  if (!raw) return [];
  try {
    const parsed = procureFlowProcessSchema.array().safeParse(JSON.parse(raw));
    if (!parsed.success) {
      window.localStorage.removeItem(storageKey);
      return [];
    }
    const owned = parsed.data.filter((process) => process.requester.domainAccount === domainAccount);
    if (owned.length !== parsed.data.length) {
      if (owned.length === 0) window.localStorage.removeItem(storageKey);
      else saveLocalProcesses(owned, domainAccount);
    }
    return owned;
  } catch {
    window.localStorage.removeItem(storageKey);
    return [];
  }
}

export function loadLocalProcess(id: string) {
  return loadLocalProcesses().find((process) => process.id === id);
}

export function persistProcess(process: ProcureFlowProcess) {
  if (typeof window === "undefined") return process;
  return persistOwnedProcess(process, requireAuthenticatedAccount());
}

function persistOwnedProcess(process: ProcureFlowProcess, domainAccount: string) {
  const parsed = parseOwnedProcess(process, domainAccount);
  if (typeof window === "undefined") return parsed;
  const processes = loadLocalProcesses(domainAccount).filter((item) => item.id !== parsed.id);
  saveLocalProcesses([parsed, ...processes].slice(0, 12), domainAccount);
  return parsed;
}

function saveLocalProcesses(processes: ProcureFlowProcess[], domainAccount: string) {
  if (typeof window === "undefined") return;
  const storageKey = getProcessStorageKey(domainAccount);
  if (processes.length === 0) {
    window.localStorage.removeItem(storageKey);
    return;
  }
  window.localStorage.setItem(storageKey, JSON.stringify(processes));
}

function requireAuthenticatedAccount() {
  const account = getStoredSession()?.user.domainAccount;
  if (!account) throw new Error("Please sign in before using ProcureFlow");
  return account;
}

async function callApi<T>(path: string, init: RequestInit, schema?: Schema<T>): Promise<T> {
  try {
    const session = getStoredSession();
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(session
          ? {
              "x-sap-agent-role": session.user.role,
              "x-sap-agent-account": session.user.domainAccount
            }
          : {}),
        ...(init.headers ?? {})
      }
    });

    const responseBody = await readResponseBody(response);
    if (!response.ok) {
      throw new PlatformApiError(`API request failed for ${path}`, {
        status: response.status,
        body: responseBody,
        network: false
      });
    }
    try {
      return schema ? schema.parse(responseBody) : (responseBody as T);
    } catch (error) {
      throw new PlatformApiError(`Invalid API response for ${path}`, {
        status: response.status,
        body: responseBody,
        network: false
      });
    }
  } catch (error) {
    if (error instanceof PlatformApiError) throw error;
    throw new PlatformApiError(`Network request failed for ${path}`, {
      body: error instanceof Error ? error.message : String(error),
      network: true
    });
  }
}

async function callApiText(path: string, init: RequestInit): Promise<string> {
  try {
    const session = getStoredSession();
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      headers: {
        ...(session
          ? {
              "x-sap-agent-role": session.user.role,
              "x-sap-agent-account": session.user.domainAccount
            }
          : {}),
        ...(init.headers ?? {})
      }
    });

    const body = await response.text();
    if (!response.ok) {
      throw new PlatformApiError(`API request failed for ${path}`, {
        status: response.status,
        body,
        network: false
      });
    }
    return body;
  } catch (error) {
    if (error instanceof PlatformApiError) throw error;
    throw new PlatformApiError(`Network request failed for ${path}`, {
      body: error instanceof Error ? error.message : String(error),
      network: true
    });
  }
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function parseOwnedProcess(value: unknown, domainAccount: string) {
  let process: ProcureFlowProcess;
  try {
    process = procureFlowProcessSchema.parse(value);
  } catch {
    throw new PlatformApiError("Invalid ProcureFlow process payload", { network: false, body: value });
  }
  if (process.requester.domainAccount !== domainAccount) {
    throw new PlatformApiError("ProcureFlow process does not belong to the authenticated account", {
      status: 403,
      network: false
    });
  }
  return process;
}

function getProcessStorageKey(domainAccount: string) {
  return `${storageKeyPrefix}:${encodeURIComponent(domainAccount)}`;
}

function createOperationId(processId: string, stage: ProcureFlowStageName, previewVersion: number) {
  const randomPart = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${processId}:${stage}:${previewVersion}:${randomPart}`;
}
