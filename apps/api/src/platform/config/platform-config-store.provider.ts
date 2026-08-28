import type { Provider } from "@nestjs/common";
import { InMemoryPlatformConfigStore } from "./in-memory-platform-config.store.js";
import type { PlatformConfigStore } from "./platform-config.store.js";
import { PrismaPlatformConfigStore } from "./prisma-platform-config.store.js";

export const PLATFORM_CONFIG_STORE = Symbol("PLATFORM_CONFIG_STORE");

export function createPlatformConfigStore(input: { driver?: string; databaseUrl?: string } = {}): PlatformConfigStore {
  if (input.driver === "prisma") {
    if (!input.databaseUrl) {
      throw new Error("DATABASE_URL is required when PLATFORM_CONFIG_STORE=prisma");
    }
    return new PrismaPlatformConfigStore();
  }
  return new InMemoryPlatformConfigStore();
}

export const platformConfigStoreProvider: Provider = {
  provide: PLATFORM_CONFIG_STORE,
  useFactory: () =>
    createPlatformConfigStore({
      driver: process.env.PLATFORM_CONFIG_STORE,
      databaseUrl: process.env.DATABASE_URL
    })
};
