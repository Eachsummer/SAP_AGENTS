import type { PlatformAuditEvent } from "@sap-agents/shared";

export type AuditEvent = PlatformAuditEvent;

export function createAuditEvent(input: Omit<AuditEvent, "occurredAt"> & { occurredAt?: string }): AuditEvent {
  return {
    ...input,
    occurredAt: input.occurredAt ?? new Date().toISOString()
  };
}
