import type { Provider } from "@nestjs/common";
import type { AgentProcessStore } from "./agent-process.store.js";
import { InMemoryAgentProcessStore } from "./in-memory-agent-process.store.js";
import { PrismaAgentProcessStore } from "./prisma-agent-process.store.js";

export const AGENT_PROCESS_STORE = Symbol("AGENT_PROCESS_STORE");

export type AgentProcessStoreDriver = "memory" | "prisma";

export function createAgentProcessStore(input: { driver?: string; databaseUrl?: string } = {}): AgentProcessStore {
  const driver = normalizeDriver(input.driver);
  if (driver === "prisma") {
    if (!input.databaseUrl) {
      throw new Error("DATABASE_URL is required when AGENT_PROCESS_STORE=prisma");
    }
    return new PrismaAgentProcessStore();
  }
  return new InMemoryAgentProcessStore();
}

export const agentProcessStoreProvider: Provider = {
  provide: AGENT_PROCESS_STORE,
  useFactory: () =>
    createAgentProcessStore({
      driver: process.env.AGENT_PROCESS_STORE,
      databaseUrl: process.env.DATABASE_URL
    })
};

function normalizeDriver(driver: string | undefined): AgentProcessStoreDriver {
  if (driver === "prisma") return "prisma";
  return "memory";
}
