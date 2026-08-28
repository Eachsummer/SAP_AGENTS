"use client";

import { platformSessionSchema, type PlatformSession, type PlatformUserRole } from "@sap-agents/shared";

const sessionStorageKey = "sap-agent-platform.session";
const sessionCookieKey = "sap-agent-session";

export function getStoredSession(): PlatformSession | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(sessionStorageKey);
  if (!raw) return null;
  try {
    const parsed = platformSessionSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || isExpired(parsed.data.expiresAt)) {
      clearStoredSession();
      return null;
    }
    return parsed.data;
  } catch {
    clearStoredSession();
    return null;
  }
}

export function storeSession(session: PlatformSession) {
  if (typeof window === "undefined") return;
  const parsed = platformSessionSchema.safeParse(session);
  if (!parsed.success || isExpired(parsed.data.expiresAt)) {
    clearStoredSession();
    return;
  }
  const maxAgeSeconds = Math.max(0, Math.floor((Date.parse(parsed.data.expiresAt) - Date.now()) / 1000));
  window.localStorage.setItem(sessionStorageKey, JSON.stringify(parsed.data));
  document.cookie = `${sessionCookieKey}=${parsed.data.user.role}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
  window.dispatchEvent(new Event("sap-agent-session-change"));
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(sessionStorageKey);
  document.cookie = `${sessionCookieKey}=; path=/; max-age=0; SameSite=Lax`;
  window.dispatchEvent(new Event("sap-agent-session-change"));
}

export function getStoredRole(): PlatformUserRole | undefined {
  return getStoredSession()?.user.role;
}

export function isAdminSession(session: PlatformSession | null) {
  return session?.user.role === "admin";
}

function isExpired(expiresAt: string) {
  const expiresAtMs = Date.parse(expiresAt);
  return !Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now();
}
