import type { PlatformConfigSummary } from "@sap-agents/shared";

export const seedPlatformConfig: PlatformConfigSummary = {
  mockMode: true,
  sapSystem: {
    systemKey: "s4-dev-300",
    displayName: "S/4HANA DEV 300",
    environment: "development",
    sapVersion: "S/4HANA DEV mock",
    systemId: "S4D",
    client: "300",
    baseUrl: "https://sap-dev-300.example.internal",
    soapRfcPath: "/sap/bc/soap/rfc",
    useMockTools: true,
    writeEnabled: false,
    paymentExecutionEnabled: false,
    accountLabel: "SAP_DEV_AGENT",
    credentialRef: "mock-secret:sap-s4-dev-300",
    allowedBapis: [
      "BAPI_REQUISITION_CREATE",
      "BAPI_PO_CREATE1",
      "BAPI_GOODSMVT_CREATE",
      "BAPI_INCOMINGINVOICE_CREATE",
      "BAPI_TRANSACTION_COMMIT",
      "Z_AGENT_PAYMENT_PROPOSAL_CREATE",
      "Z_AGENT_PAYMENT_STATUS_QUERY"
    ],
    active: true,
    lastHealthCheckStatus: "healthy"
  },
  llmProvider: {
    llmProviderKey: "anthropic-compatible-default",
    displayName: "Volc Ark Anthropic-compatible Provider",
    environment: "local",
    providerType: "anthropic-compatible",
    baseUrl: "https://ark.cn-beijing.volces.com/api/coding",
    modelName: "deepseek-v4-flash",
    modelOptions: ["deepseek-v4-flash", "anthropic-compatible-model", "claude-sonnet", "claude-opus"],
    apiKeyRef: "env:ARK_ANTHROPIC_API_KEY",
    allowedUseCases: ["intent_understanding", "follow_up", "sap_return_explanation"],
    active: true,
    lastHealthCheckStatus: "healthy"
  },
  activeSapSystemKey: "s4-dev-300",
  activeLlmProviderKey: "anthropic-compatible-default",
  sapSystems: [
    {
      systemKey: "s4-dev-300",
      displayName: "S/4HANA DEV 300",
      environment: "development",
      sapVersion: "S/4HANA DEV mock",
      systemId: "S4D",
      client: "300",
      baseUrl: "https://sap-dev-300.example.internal",
      soapRfcPath: "/sap/bc/soap/rfc",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      accountLabel: "SAP_DEV_AGENT",
      credentialRef: "mock-secret:sap-s4-dev-300",
      allowedBapis: [
        "BAPI_REQUISITION_CREATE",
        "BAPI_PO_CREATE1",
        "BAPI_GOODSMVT_CREATE",
        "BAPI_INCOMINGINVOICE_CREATE",
        "BAPI_TRANSACTION_COMMIT",
        "Z_AGENT_PAYMENT_PROPOSAL_CREATE",
        "Z_AGENT_PAYMENT_STATUS_QUERY"
      ],
      active: true,
      lastHealthCheckStatus: "healthy"
    },
    {
      systemKey: "s4-test-600",
      displayName: "S/4HANA TEST 600",
      environment: "test",
      sapVersion: "S/4HANA TEST mock",
      systemId: "S4T",
      client: "600",
      baseUrl: "https://sap-test-600.example.internal",
      soapRfcPath: "/sap/bc/soap/rfc",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      accountLabel: "SAP_TEST_AGENT",
      credentialRef: "mock-secret:sap-s4-test-600",
      allowedBapis: [
        "BAPI_REQUISITION_CREATE",
        "BAPI_PO_CREATE1",
        "BAPI_GOODSMVT_CREATE",
        "BAPI_INCOMINGINVOICE_CREATE",
        "BAPI_TRANSACTION_COMMIT",
        "Z_AGENT_PAYMENT_PROPOSAL_CREATE",
        "Z_AGENT_PAYMENT_STATUS_QUERY"
      ],
      active: false,
      lastHealthCheckStatus: "warning"
    },
    {
      systemKey: "s4-prod-800",
      displayName: "S/4HANA PROD 800",
      environment: "production",
      sapVersion: "S/4HANA PROD readiness placeholder",
      systemId: "S4P",
      client: "800",
      baseUrl: "https://sap-prod-800.example.internal",
      soapRfcPath: "/sap/bc/soap/rfc",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      accountLabel: "SAP_PROD_AGENT_REF",
      credentialRef: "mock-secret:sap-s4-prod-800",
      allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE"],
      active: false,
      lastHealthCheckStatus: "unknown"
    }
  ],
  llmProviders: [
    {
      llmProviderKey: "openai-compatible-default",
      displayName: "OpenAI-compatible Provider",
      environment: "local",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      modelName: "openai-compatible-model",
      modelOptions: ["openai-compatible-model", "gpt-4.1", "gpt-4o"],
      apiKeyRef: "mock-secret:openai-compatible-default",
      allowedUseCases: ["intent_understanding", "field_extraction", "follow_up", "sap_return_explanation"],
      active: false,
      lastHealthCheckStatus: "healthy"
    },
    {
      llmProviderKey: "anthropic-compatible-default",
      displayName: "Volc Ark Anthropic-compatible Provider",
      environment: "local",
      providerType: "anthropic-compatible",
      baseUrl: "https://ark.cn-beijing.volces.com/api/coding",
      modelName: "deepseek-v4-flash",
      modelOptions: ["deepseek-v4-flash", "anthropic-compatible-model", "claude-sonnet", "claude-opus"],
      apiKeyRef: "env:ARK_ANTHROPIC_API_KEY",
      allowedUseCases: ["intent_understanding", "follow_up", "sap_return_explanation"],
      active: true,
      lastHealthCheckStatus: "healthy"
    }
  ]
};
