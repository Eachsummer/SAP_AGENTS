import { describe, expect, it } from "vitest";
import { InMemoryPlatformConfigStore } from "../in-memory-platform-config.store.js";
import { resetMockPlatformConfig, setMockPlatformConfigSummary } from "../platform-config.mock.js";
import { PlatformConfigService } from "../platform-config.service.js";

describe("PlatformConfigService persistence", () => {
  it("hydrates the active SAP and LLM configuration on module init", async () => {
    const store = new InMemoryPlatformConfigStore();
    const seedService = new PlatformConfigService(store);
    seedService.activateSapSystem("s4-test-600");
    seedService.activateLlmProvider("openai-compatible-default", { modelName: "internal-model-v2" });
    await store.save(seedService.getSummary());
    resetMockPlatformConfig();

    const restoredService = new PlatformConfigService(store);
    await restoredService.onModuleInit();

    expect(restoredService.getSummary()).toMatchObject({
      activeSapSystemKey: "s4-test-600",
      activeLlmProviderKey: "openai-compatible-default",
      sapSystem: { systemKey: "s4-test-600" },
      llmProvider: { llmProviderKey: "openai-compatible-default", modelName: "internal-model-v2" }
    });
    resetMockPlatformConfig();
  });

  it("persists admin mutations before returning and rolls back when persistence fails", async () => {
    const store = new InMemoryPlatformConfigStore();
    const service = new PlatformConfigService(store);

    await service.updateSapSystemPersisted("s4-dev-300", {
      baseUrl: "https://sap-dev.corp.internal",
      client: "301",
      credentialRef: "secret:sap-dev-301"
    });

    await expect(store.load()).resolves.toMatchObject({
      sapSystems: expect.arrayContaining([
        expect.objectContaining({
          systemKey: "s4-dev-300",
          baseUrl: "https://sap-dev.corp.internal",
          client: "301",
          credentialRef: "secret:sap-dev-301"
        })
      ])
    });

    const before = service.getSummary();
    const failingStore = {
      load: async () => before,
      save: async () => {
        throw new Error("database unavailable");
      }
    };
    const failingService = new PlatformConfigService(failingStore);
    setMockPlatformConfigSummary(before);

    await expect(failingService.activateSapSystemPersisted("s4-test-600")).rejects.toThrow("database unavailable");
    expect(failingService.getSummary().activeSapSystemKey).toBe(before.activeSapSystemKey);
    resetMockPlatformConfig();
  });

  it("strips unknown secret fields before saving a snapshot", async () => {
    const store = new InMemoryPlatformConfigStore();
    const service = new PlatformConfigService(store);

    await service.updateLlmProviderPersisted("openai-compatible-default", {
      modelName: "internal-model",
      apiKeyRef: "secret:openai-prod",
      apiKey: "must-not-persist"
    } as never);

    const saved = await store.load();
    expect(JSON.stringify(saved)).not.toContain("must-not-persist");
    expect(JSON.stringify(saved)).not.toMatch(/"apiKey"\s*:/);
    resetMockPlatformConfig();
  });
});
