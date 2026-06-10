import type { AgentKey } from "@sap-agents/shared";

export type MemoryType = "process" | "conversation" | "user_preference" | "domain_knowledge" | "audit";

export type MemoryVisibility = "llm_allowed" | "audit_only" | "redacted_required";

export type MemoryRecord = {
  id: string;
  agentKey: AgentKey;
  type: MemoryType;
  visibility: MemoryVisibility;
  content: Record<string, unknown>;
  createdAt: string;
  ownerKey?: string;
  processId?: string;
  expiresAt?: string;
};

export type MemoryWriteInput = Omit<MemoryRecord, "id" | "createdAt"> & {
  id?: string;
  createdAt?: string;
};

export type MemoryQuery = {
  agentKey: AgentKey;
  ownerKey?: string;
  processId?: string;
};

export type MemoryManager = {
  list(): MemoryRecord[];
  write(input: MemoryWriteInput): MemoryRecord;
  retrieve(query: MemoryQuery): MemoryRecord[];
  retrieveForLlm(query: MemoryQuery): MemoryRecord[];
};

const secretKeyPattern = /password|apiKey|token|authorization|secret/i;

function matchesQuery(record: MemoryRecord, query: MemoryQuery): boolean {
  if (record.agentKey !== query.agentKey) {
    return false;
  }
  if (query.processId && record.processId !== query.processId) {
    return false;
  }
  if (query.ownerKey && record.ownerKey !== query.ownerKey) {
    return false;
  }
  return true;
}

function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !secretKeyPattern.test(key))
      .map(([key, entry]) => [key, redactSecrets(entry)])
  );
}

export function createMemoryManager(initialRecords: MemoryRecord[] = []): MemoryManager {
  const records = [...initialRecords];

  return {
    list: () => [...records],
    write: (input) => {
      const record: MemoryRecord = {
        ...input,
        id: input.id ?? `mem-${Date.now()}-${records.length + 1}`,
        createdAt: input.createdAt ?? new Date().toISOString()
      };
      records.push(record);
      return record;
    },
    retrieve: (query) => records.filter((record) => matchesQuery(record, query)),
    retrieveForLlm: (query) =>
      records
        .filter((record) => matchesQuery(record, query) && record.visibility === "llm_allowed")
        .map((record) => ({
          ...record,
          content: redactSecrets(record.content) as Record<string, unknown>
        }))
  };
}
