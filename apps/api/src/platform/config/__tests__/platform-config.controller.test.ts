import "reflect-metadata";
import { afterEach, describe, expect, it } from "vitest";
import { PlatformConfigController } from "../platform-config.controller.js";
import { PlatformConfigService } from "../platform-config.service.js";

const envKeysToClean = ["SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME", "SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD"];

describe("Platform config API", () => {
  afterEach(() => {
    for (const key of envKeysToClean) {
      delete process.env[key];
    }
  });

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
      llmProviderKey: "anthropic-compatible-default",
      providerType: "anthropic-compatible",
      baseUrl: "https://ark.cn-beijing.volces.com/api/coding",
      modelName: "deepseek-v4-flash",
      apiKeyRef: "env:ARK_ANTHROPIC_API_KEY"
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
    service.activateLlmProvider("anthropic-compatible-default", { modelName: "deepseek-v4-flash" });
  });

  it("returns health summaries that are safe for frontend admin display", () => {
    const service = new PlatformConfigService();
    const health = service.testConnections();

    expect(health.sapSystem.status).toBe("healthy");
    expect(health.sapSystem.executorReady).toBe(false);
    expect(health.sapSystem.executionMode).toBe("mock");
    expect(health.llmProvider.status).toBe("healthy");
    expect(JSON.stringify(health)).not.toMatch(/"password"\s*:|apiKey["]\s*:|token|Authorization|clientSecret/i);
  });

  it("updates SAP and LLM configuration summaries for Phase 4 readiness without exposing raw secrets", () => {
    const service = new PlatformConfigService();
    try {
      const sapSummary = service.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: true,
        paymentExecutionEnabled: true,
        allowedBapis: ["BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE"]
      });

      expect(sapSummary.sapSystems?.find((system) => system.systemKey === "s4-dev-300")).toMatchObject({
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: true,
        paymentExecutionEnabled: false,
        allowedBapis: ["BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE"]
      });

      const llmSummary = service.updateLlmProvider("openai-compatible-default", {
        baseUrl: "https://llm-gateway.internal/v1",
        apiKeyRef: "secret:internal-openai-compatible",
        modelName: "company-procure-model",
        allowedUseCases: ["intent_understanding", "field_extraction"]
      });

      expect(llmSummary.llmProviders?.find((provider) => provider.llmProviderKey === "openai-compatible-default")).toMatchObject({
        baseUrl: "https://llm-gateway.internal/v1",
        apiKeyRef: "secret:internal-openai-compatible",
        modelName: "company-procure-model",
        allowedUseCases: ["intent_understanding", "field_extraction"]
      });
      expect(JSON.stringify({ sapSummary, llmSummary })).not.toMatch(/password|apiKey["]|token|Authorization|clientSecret/i);
    } finally {
      service.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev-300.example.internal",
        client: "300",
        credentialRef: "mock-secret:sap-s4-dev-300",
        useMockTools: true,
        writeEnabled: false,
        paymentExecutionEnabled: false,
        allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE", "BAPI_TRANSACTION_COMMIT"]
      });
      service.updateLlmProvider("openai-compatible-default", {
        baseUrl: "https://api.openai.com/v1",
        apiKeyRef: "mock-secret:openai-compatible-default",
        modelName: "openai-compatible-model",
        allowedUseCases: ["intent_understanding", "field_extraction", "follow_up", "sap_return_explanation"]
      });
    }
  });

  it("reports real-ready when active DEV/Sandbox SAP credentials are available through env bridge", () => {
    const service = new PlatformConfigService();
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      service.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: true,
        paymentExecutionEnabled: false
      });
      service.activateSapSystem("s4-dev-300");

      const health = service.testConnections();

      expect(health.sapSystem.executionMode).toBe("real-ready");
      expect(health.sapSystem.executorReady).toBe(true);
      expect(health.sapSystem.credentialEnvKeys).toEqual({
        usernameKey: "SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME",
        passwordKey: "SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD"
      });
      expect(JSON.stringify(health)).not.toMatch(/top-secret|"password"\s*:|apiKey["]\s*:|token|Authorization/i);
    } finally {
      service.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev-300.example.internal",
        client: "300",
        credentialRef: "mock-secret:sap-s4-dev-300",
        useMockTools: true,
        writeEnabled: false,
        paymentExecutionEnabled: false,
        allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE", "BAPI_TRANSACTION_COMMIT"]
      });
    }
  });

  it("reports read-only SAP Tool preflight status without executing SAP or leaking credentials", () => {
    const service = new PlatformConfigService();

    const mockPreflight = service.getSapReadPreflight();
    expect(mockPreflight).toMatchObject({
      ready: false,
      toolName: "query_payment_status",
      intent: "read-only",
      executionMode: "mock",
      checks: expect.arrayContaining([
        expect.objectContaining({
          key: "mockDisabled",
          passed: false
        })
      ])
    });
    expect(mockPreflight.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "endpointConfigured", passed: false }),
        expect.objectContaining({ key: "credentialReferenceConfigured", passed: false })
      ])
    );

    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD = "top-secret";

    try {
      service.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev.corp.internal",
        client: "301",
        credentialRef: "secret:sap-s4-dev-301",
        useMockTools: false,
        writeEnabled: false,
        paymentExecutionEnabled: false
      });
      service.activateSapSystem("s4-dev-300");

      const preflight = service.getSapReadPreflight();

      expect(preflight).toMatchObject({
        ready: true,
        toolName: "query_payment_status",
        intent: "read-only",
        executionMode: "real-ready",
        endpoint: "https://sap-dev.corp.internal/sap/bc/soap/rfc",
        client: "301",
        credentialEnvKeys: {
          usernameKey: "SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME",
          passwordKey: "SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD"
        }
      });
      expect(preflight.checks.every((check) => check.passed)).toBe(true);
      expect(JSON.stringify(preflight)).not.toMatch(/top-secret|"password"\s*:|apiKey["]\s*:|token|Authorization|BAPI_|RFC_/i);
    } finally {
      service.updateSapSystem("s4-dev-300", {
        baseUrl: "https://sap-dev-300.example.internal",
        client: "300",
        credentialRef: "mock-secret:sap-s4-dev-300",
        useMockTools: true,
        writeEnabled: false,
        paymentExecutionEnabled: false,
        allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE", "BAPI_TRANSACTION_COMMIT"]
      });
      delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_USERNAME;
      delete process.env.SAP_CREDENTIAL_SAP_S4_DEV_301_PASSWORD;
    }
  });
});
