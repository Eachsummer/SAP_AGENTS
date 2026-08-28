import { platformConfigSummarySchema, type PlatformConfigSummary } from "@sap-agents/shared";
import type { PlatformConfigStore } from "./platform-config.store.js";

export class InMemoryPlatformConfigStore implements PlatformConfigStore {
  private snapshot?: PlatformConfigSummary;

  async load() {
    return this.snapshot ? cloneAndSanitize(this.snapshot) : undefined;
  }

  async save(summary: PlatformConfigSummary) {
    this.snapshot = cloneAndSanitize(summary);
  }
}

function cloneAndSanitize(summary: PlatformConfigSummary) {
  return platformConfigSummarySchema.parse(JSON.parse(JSON.stringify(summary)));
}
