import "reflect-metadata";
import { describe, expect, it } from "vitest";
import { PlatformConfigController } from "../platform-config.controller.js";
import { PlatformConfigService } from "../platform-config.service.js";

describe("Platform config API", () => {
  it("uses platform-config as the admin-safe config summary route", () => {
    expect(Reflect.getMetadata("path", PlatformConfigController)).toBe("platform-config");
  });

  it("returns SAP and internal LLM summaries without raw secrets", () => {
    const service = new PlatformConfigService();
    const summary = service.getSummary();

    expect(summary.mockMode).toBe(true);
    expect(summary.sapSystem).toMatchObject({
      systemKey: "s4-dev-300",
      client: "300",
      soapRfcPath: "/sap/bc/soap/rfc",
      credentialRef: "mock-secret:sap-s4-dev-300",
      writeEnabled: false,
      paymentExecutionEnabled: false
    });
    expect(summary.llmProvider).toMatchObject({
      llmProviderKey: "openai-compatible-default",
      providerType: "openai-compatible",
      modelName: "openai-compatible-model",
      apiKeyRef: "mock-secret:openai-compatible-default"
    });
    expect(summary.sapSystems?.map((system) => system.client)).toEqual(["300", "600", "800"]);
    expect(summary.llmProviders?.map((provider) => provider.providerType)).toEqual(["openai-compatible", "anthropic-compatible"]);
    expect(JSON.stringify(summary)).not.toMatch(/password|apiKey["]|token|Authorization|clientSecret/i);
  });

  it("switches active SAP and LLM provider summaries without exposing secrets", () => {
    const service = new PlatformConfigService();

    const sapSummary = service.activateSapSystem("s4-test-600");
    expect(sapSummary.sapSystem).toMatchObject({ systemKey: "s4-test-600", client: "600", active: true });

    const llmSummary = service.activateLlmProvider("anthropic-compatible-default", { modelName: "finance-agent-model" });
    expect(llmSummary.llmProvider).toMatchObject({
      llmProviderKey: "anthropic-compatible-default",
      providerType: "anthropic-compatible",
      modelName: "finance-agent-model",
      active: true
    });
    expect(JSON.stringify(llmSummary)).not.toMatch(/password|apiKey["]|token|Authorization|clientSecret/i);

    service.activateSapSystem("s4-dev-300");
    service.activateLlmProvider("openai-compatible-default", { modelName: "openai-compatible-model" });
  });

  it("returns health summaries that are safe for frontend admin display", () => {
    const service = new PlatformConfigService();
    const health = service.testConnections();

    expect(health.sapSystem.status).toBe("healthy");
    expect(health.llmProvider.status).toBe("healthy");
    expect(JSON.stringify(health)).not.toMatch(/password|apiKey["]|token|Authorization|clientSecret/i);
  });
});
