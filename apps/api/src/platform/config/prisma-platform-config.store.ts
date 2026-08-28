import { Prisma, PrismaClient } from "@prisma/client";
import { platformConfigSummarySchema, type PlatformConfigSummary } from "@sap-agents/shared";
import type { PlatformConfigStore } from "./platform-config.store.js";

type PlatformConfigPrismaClient = {
  platformConfigSnapshot: {
    upsert(input: {
      where: { id: string };
      create: { id: string; configJson: Prisma.InputJsonValue; updatedAt: Date };
      update: { configJson: Prisma.InputJsonValue; updatedAt: Date };
    }): Promise<unknown>;
    findUnique(input: { where: { id: string } }): Promise<{ configJson: unknown } | null>;
  };
};

const SNAPSHOT_ID = "default";

export class PrismaPlatformConfigStore implements PlatformConfigStore {
  constructor(private readonly prisma: PlatformConfigPrismaClient = new PrismaClient() as unknown as PlatformConfigPrismaClient) {}

  async load(): Promise<PlatformConfigSummary | undefined> {
    const row = await this.prisma.platformConfigSnapshot.findUnique({ where: { id: SNAPSHOT_ID } });
    return row ? platformConfigSummarySchema.parse(row.configJson) : undefined;
  }

  async save(summary: PlatformConfigSummary): Promise<void> {
    const sanitized = platformConfigSummarySchema.parse(summary);
    const configJson = JSON.parse(JSON.stringify(sanitized)) as Prisma.InputJsonValue;
    const updatedAt = new Date();
    await this.prisma.platformConfigSnapshot.upsert({
      where: { id: SNAPSHOT_ID },
      create: { id: SNAPSHOT_ID, configJson, updatedAt },
      update: { configJson, updatedAt }
    });
  }
}
