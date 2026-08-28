import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformSession, ProcureFlowProcess } from "@sap-agents/shared";
import { seedProcess } from "./procure-flow-data";
import { storeSession } from "./auth-client";
import {
  PlatformApiError,
  confirmProcess,
  createConfirmationRequest,
  describePlatformApiError,
  getProcessConversation,
  listPendingTasks,
  listProcesses,
  loadLocalProcesses,
  persistProcess,
  resolveApiBaseUrl
} from "./platform-api";

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

const storage = new MemoryStorage();

function session(domainAccount: string): PlatformSession {
  return {
    user: {
      id: domainAccount,
      domainAccount,
      displayName: domainAccount,
      initials: "TU",
      role: "user",
      roleLabel: "普通用户",
      allowedRoutes: ["/"],
      allowedActions: ["agent.process.view"]
    },
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString()
  };
}

function processFor(domainAccount: string, id: string): ProcureFlowProcess {
  return {
    ...structuredClone(seedProcess),
    id,
    requester: { domainAccount }
  };
}

function installBrowser() {
  vi.stubGlobal("window", {
    localStorage: storage,
    dispatchEvent: vi.fn()
  });
  vi.stubGlobal("document", { cookie: "" });
}

describe("platform API boundary", () => {
  beforeEach(() => {
    storage.clear();
    installBrowser();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the portal host for the API when a LAN browser receives a localhost default", () => {
    expect(resolveApiBaseUrl("http://localhost:4000", { protocol: "http:", hostname: "10.33.163.138" })).toBe(
      "http://10.33.163.138:4000"
    );
    expect(resolveApiBaseUrl("http://api.internal:4000", { protocol: "http:", hostname: "10.33.163.138" })).toBe(
      "http://api.internal:4000"
    );
  });

  it("isolates cached processes by the authenticated account", () => {
    storeSession(session("corp\\alice"));
    persistProcess(processFor("corp\\alice", "PF-ALICE"));

    storeSession(session("corp\\bob"));
    expect(loadLocalProcesses()).toEqual([]);
    persistProcess(processFor("corp\\bob", "PF-BOB"));

    expect(loadLocalProcesses().map((process) => process.id)).toEqual(["PF-BOB"]);
    storeSession(session("corp\\alice"));
    expect(loadLocalProcesses().map((process) => process.id)).toEqual(["PF-ALICE"]);
  });

  it("keeps a successful empty API list empty instead of falling back to cache", async () => {
    storeSession(session("corp\\alice"));
    persistProcess(processFor("corp\\alice", "PF-CACHED"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]", { status: 200 })));

    await expect(listProcesses()).resolves.toEqual([]);
    expect(loadLocalProcesses()).toEqual([]);
  });

  it("ignores and clears invalid or cross-account cached entries", () => {
    storeSession(session("corp\\alice"));
    storage.setItem(
      "sap-agent-platform.processes:corp%5Calice",
      JSON.stringify([processFor("corp\\bob", "PF-BOB"), { id: "broken" }])
    );

    expect(loadLocalProcesses()).toEqual([]);
    expect(storage.getItem("sap-agent-platform.processes:corp%5Calice")).toBeNull();
  });

  it("preserves HTTP conflict details as a typed API error", async () => {
    storeSession(session("corp\\alice"));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "STALE_PREVIEW", message: "preview changed" }), {
          status: 409,
          headers: { "content-type": "application/json" }
        })
      )
    );

    const request = {
      stage: "GR" as const,
      previewVersion: 3,
      idempotencyKey: "confirm-operation-1"
    };

    await expect(confirmProcess("PF-1", request)).rejects.toMatchObject({
      name: "PlatformApiError",
      status: 409,
      network: false,
      body: { code: "STALE_PREVIEW", message: "preview changed" }
    });
  });

  it("describes network, authentication, and conflict errors without claiming local execution", () => {
    expect(describePlatformApiError(new PlatformApiError("offline", { network: true }), "推进流程")).toContain("网络");
    expect(describePlatformApiError(new PlatformApiError("expired", { status: 401 }), "推进流程")).toContain("登录");
    expect(describePlatformApiError(new PlatformApiError("conflict", { status: 409 }), "推进流程")).toContain("状态已变化");
    expect(describePlatformApiError(new Error("unknown"), "推进流程")).not.toContain("已推进");
  });

  it("reuses the exact confirmation request across retries", async () => {
    storeSession(session("corp\\alice"));
    const process = processFor("corp\\alice", "PF-CONFIRM");
    process.currentStage = "GR";
    process.currentStatus = "WaitingUser";
    process.stages.GR = {
      ...process.stages.GR!,
      inputVersion: 4,
      confirmation: {
        status: "pending",
        requiredReason: "库存影响需要确认",
        previewVersion: 4,
        preview: { quantity: 5 }
      }
    };
    const request = createConfirmationRequest(process, {
      comment: "确认收货",
      idempotencyKey: "stable-confirm-key"
    });
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("connection reset"))
      .mockResolvedValueOnce(new Response(JSON.stringify(process), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(confirmProcess(process.id, request)).rejects.toMatchObject({ network: true });
    await expect(confirmProcess(process.id, request)).resolves.toMatchObject({ id: process.id });

    const sentBodies = fetchMock.mock.calls.map((call) => JSON.parse(String(call[1]?.body)));
    expect(sentBodies).toEqual([
      expect.objectContaining(request),
      expect.objectContaining(request)
    ]);
  });

  it("rejects an invalid pending-task response", async () => {
    storeSession(session("corp\\alice"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{ bad: true }]), { status: 200 })));

    await expect(listPendingTasks()).rejects.toMatchObject({
      name: "PlatformApiError",
      network: false,
      status: 200
    });
  });

  it("rejects an invalid process-conversation response", async () => {
    storeSession(session("corp\\alice"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{ role: "agent" }]), { status: 200 })));

    await expect(getProcessConversation("PF-1")).rejects.toMatchObject({
      name: "PlatformApiError",
      network: false,
      status: 200
    });
  });
});
