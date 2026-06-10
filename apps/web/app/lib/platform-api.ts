import type { ProcureFlowProcess } from "@sap-agents/shared";
import type { PlatformConfigSummary } from "@sap-agents/shared";
import { seedProcess } from "./procure-flow-data";

const storageKey = "sap-agent-platform.processes";
const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

type CreateProcessInput = {
  message: string;
  initialStage?: string;
};

type ConfirmProcessInput = {
  confirmedBy?: string;
  comment?: string;
};

export async function createProcureFlowProcess(input: CreateProcessInput) {
  const process = await callApi<ProcureFlowProcess>("/agent-processes", {
    method: "POST",
    body: JSON.stringify({
      agentKey: "procure-flow",
      message: input.message,
      requester: { domainAccount: "corp\\demo.user" },
      initialStage: input.initialStage ?? "PR"
    })
  });
  return persistProcess(process);
}

export async function listProcesses() {
  const processes = await callApi<ProcureFlowProcess[]>("/agent-processes", { method: "GET" });
  if (processes.length > 0) {
    saveLocalProcesses(processes);
    return processes;
  }
  return loadLocalProcesses();
}

export async function getProcess(id: string) {
  const process = await callApi<ProcureFlowProcess>(`/agent-processes/${id}`, { method: "GET" });
  return persistProcess(process);
}

export async function advanceProcess(id: string) {
  const process = await callApi<ProcureFlowProcess>(`/agent-processes/${id}/advance`, { method: "POST" });
  return persistProcess(process);
}

export async function confirmProcess(id: string, input: ConfirmProcessInput = {}) {
  const process = await callApi<ProcureFlowProcess>(`/agent-processes/${id}/confirm`, {
    method: "POST",
    body: JSON.stringify({
      confirmedBy: input.confirmedBy ?? "corp\\demo.user",
      comment: input.comment
    })
  });
  return persistProcess(process);
}

export async function getPlatformConfig() {
  return callApi<PlatformConfigSummary>("/platform-config", { method: "GET" });
}

export async function activateSapSystem(systemKey: string) {
  return callApi<PlatformConfigSummary>(`/platform-config/sap-systems/${systemKey}/activate`, { method: "POST" });
}

export async function activateLlmProvider(providerKey: string, modelName?: string) {
  return callApi<PlatformConfigSummary>(`/platform-config/llm-providers/${providerKey}/activate`, {
    method: "POST",
    body: JSON.stringify({ modelName })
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

export function loadLocalProcesses() {
  if (typeof window === "undefined") return [seedProcess];
  const raw = window.localStorage.getItem(storageKey);
  if (!raw) return [seedProcess];
  try {
    const parsed = JSON.parse(raw) as ProcureFlowProcess[];
    return parsed.length > 0 ? parsed : [seedProcess];
  } catch {
    return [seedProcess];
  }
}

export function loadLocalProcess(id: string) {
  return loadLocalProcesses().find((process) => process.id === id) ?? seedProcess;
}

export function persistProcess(process: ProcureFlowProcess) {
  if (typeof window === "undefined") return process;
  const processes = loadLocalProcesses().filter((item) => item.id !== process.id);
  saveLocalProcesses([process, ...processes].slice(0, 12));
  return process;
}

function saveLocalProcesses(processes: ProcureFlowProcess[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(storageKey, JSON.stringify(processes));
}

async function callApi<T>(path: string, init: RequestInit): Promise<T> {
  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(init.headers ?? {})
      }
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }

    return (await response.json()) as T;
  } catch (error) {
    throw new Error(`API unavailable for ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
