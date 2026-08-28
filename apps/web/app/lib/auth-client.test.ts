import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getStoredSession } from "./auth-client";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

const storage = new MemoryStorage();

describe("auth client boundary", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: storage, dispatchEvent: vi.fn() });
    vi.stubGlobal("document", { cookie: "" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears a session that does not match the shared schema", () => {
    storage.setItem("sap-agent-platform.session", JSON.stringify({ user: { role: "admin" } }));

    expect(getStoredSession()).toBeNull();
    expect(storage.getItem("sap-agent-platform.session")).toBeNull();
  });

  it("clears an expired session when expiresAt is present", () => {
    storage.setItem(
      "sap-agent-platform.session",
      JSON.stringify({
        user: {
          id: "user",
          domainAccount: "corp\\user",
          displayName: "User",
          initials: "U",
          role: "user",
          roleLabel: "普通用户",
          allowedRoutes: ["/"],
          allowedActions: []
        },
        issuedAt: "2026-01-01T00:00:00.000Z",
        expiresAt: "2026-01-01T01:00:00.000Z"
      })
    );

    expect(getStoredSession()).toBeNull();
    expect(storage.getItem("sap-agent-platform.session")).toBeNull();
  });
});
