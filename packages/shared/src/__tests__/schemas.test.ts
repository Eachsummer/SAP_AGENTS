import { describe, expect, it } from "vitest";
import {
  llmProviderConfigSummarySchema,
  platformConfigSummarySchema,
  procureFlowProcessSchema,
  procureFlowStageSchema,
  sapSystemConfigSummarySchema
} from "../index.js";

describe("shared ProcureFlow schemas", () => {
  it("accepts the 5-state model for every ProcureFlow stage", () => {
    const stage = procureFlowStageSchema.parse({
      stage: "GR",
      status: "WaitingUser",
      input: { purchaseOrderNumber: "4500001234" },
      validation: null,
      confirmation: {
        status: "pending",
        requiredReason: "GR affects inventory and needs user responsibility confirmation",
        preview: { quantity: 100 }
      },
      sapResult: null
    });

    expect(stage.stage).toBe("GR");
    expect(stage.status).toBe("WaitingUser");
  });

  it("rejects statuses outside Collecting, Checking, WaitingUser, Running, Done, and Error", () => {
    expect(() =>
      procureFlowProcessSchema.parse({
        id: "PF-1",
        agentKey: "procure-flow",
        agentDisplayName: "SAP ProcureFlow Agent",
        requester: { domainAccount: "corp\\lin" },
        currentStage: "PR",
        currentStatus: "Paused",
        stages: {},
        context: {},
        auditLog: [],
        createdAt: "2026-06-04T00:00:00.000Z",
        updatedAt: "2026-06-04T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("accepts platform SAP and LLM config summaries without raw secrets", () => {
    const sapSystem = sapSystemConfigSummarySchema.parse({
      systemKey: "s4-dev-300",
      displayName: "S/4HANA DEV 300",
      environment: "development",
      client: "300",
      baseUrl: "https://sap-dev-300.example.internal",
      soapRfcPath: "/sap/bc/soap/rfc",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      accountLabel: "SAP_DEV_AGENT",
      credentialRef: "mock-secret:sap-s4-dev-300",
      allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1"],
      active: true,
      lastHealthCheckStatus: "healthy"
    });
    const llmProvider = llmProviderConfigSummarySchema.parse({
      llmProviderKey: "openai-compatible-default",
      displayName: "OpenAI-compatible Provider",
      environment: "local",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      modelName: "openai-compatible-model",
      modelOptions: ["openai-compatible-model"],
      apiKeyRef: "mock-secret:openai-compatible-default",
      allowedUseCases: ["intent_understanding"],
      active: true,
      lastHealthCheckStatus: "healthy"
    });

    const config = platformConfigSummarySchema.parse({
      mockMode: true,
      sapSystem,
      llmProvider,
      activeSapSystemKey: sapSystem.systemKey,
      activeLlmProviderKey: llmProvider.llmProviderKey,
      sapSystems: [sapSystem],
      llmProviders: [llmProvider]
    });

    expect(config.sapSystem.credentialRef).toBe("mock-secret:sap-s4-dev-300");
    expect(config.llmProvider.apiKeyRef).toBe("mock-secret:openai-compatible-default");
    expect(config.sapSystems?.[0]?.client).toBe("300");
    expect(config.llmProviders?.[0]?.providerType).toBe("openai-compatible");
    expect(JSON.stringify(config)).not.toMatch(/password|apiKey["]|token|Authorization/i);
  });
});
