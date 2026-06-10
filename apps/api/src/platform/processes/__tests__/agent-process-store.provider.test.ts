import { describe, expect, it } from "vitest";
import { InMemoryAgentProcessStore } from "../in-memory-agent-process.store.js";
import { PrismaAgentProcessStore } from "../prisma-agent-process.store.js";
import { createAgentProcessStore } from "../agent-process-store.provider.js";

describe("Agent process store provider", () => {
  it("uses memory store by default and Prisma when explicitly requested", () => {
    expect(createAgentProcessStore({ driver: undefined })).toBeInstanceOf(InMemoryAgentProcessStore);
    expect(createAgentProcessStore({ driver: "memory" })).toBeInstanceOf(InMemoryAgentProcessStore);
    expect(createAgentProcessStore({ driver: "prisma", databaseUrl: "postgresql://user:pass@localhost:5432/db" })).toBeInstanceOf(
      PrismaAgentProcessStore
    );
  });
});
