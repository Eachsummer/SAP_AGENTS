import type { PlatformConfigSummary } from "@sap-agents/shared";

export type PlatformConfigStore = {
  load(): Promise<PlatformConfigSummary | undefined>;
  save(summary: PlatformConfigSummary): Promise<void>;
};
