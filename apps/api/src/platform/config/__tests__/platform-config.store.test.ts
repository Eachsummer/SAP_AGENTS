import { describe, expect, it } from "vitest";
import { InMemoryPlatformConfigStore } from "../in-memory-platform-config.store.js";
import { createDefaultPlatformConfigSummary } from "../platform-config.mock.js";
import { createPlatformConfigStore } from "../platform-config-store.provider.js";
import { PrismaPlatformConfigStore } from "../prisma-platform-config.store.js";

describe("Platform config store", () => {
  it("stores an isolated config snapshot in memory", async () => {
    const store = new InMemoryPlatformConfigStore();
    const summary = createDefaultPlatformConfigSummary();
    summary.sapSystem.client = "301";

    await store.save(summary);
    summary.sapSystem.client = "999";

    await expect(store.load()).resolves.toMatchObject({
      sapSystem: { client: "301" }
    });
  });

  it("uses memory by default and Prisma when explicitly configured", () => {
    expect(createPlatformConfigStore()).toBeInstanceOf(InMemoryPlatformConfigStore);
    expect(
      createPlatformConfigStore({
        driver: "prisma",
        databaseUrl: "postgresql://user:pass@localhost:5432/db"
      })
    ).toBeInstanceOf(PrismaPlatformConfigStore);
  });

  it("upserts and loads the Prisma config snapshot", async () => {
    let row: { id: string; configJson: unknown; updatedAt: Date } | null = null;
    const prisma = {
      platformConfigSnapshot: {
        upsert: async ({ create, update }: { create: typeof row; update: Partial<NonNullable<typeof row>> }) => {
          row = row ? { ...row, ...update } : create;
        },
        findUnique: async () => row
      }
    };
    const store = new PrismaPlatformConfigStore(
      prisma as unknown as ConstructorParameters<typeof PrismaPlatformConfigStore>[0]
    );
    const summary = createDefaultPlatformConfigSummary();
    summary.activeSapSystemKey = "s4-test-600";

    await store.save(summary);

    await expect(store.load()).resolves.toMatchObject({
      activeSapSystemKey: "s4-test-600"
    });
  });
});
