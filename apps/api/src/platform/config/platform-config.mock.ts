import {
  platformConfigSummarySchema,
  type LlmProviderConfigSummary,
  type PlatformConfigSummary,
  type SapSystemConfigSummary
} from "@sap-agents/shared";

export const mockSapSystemSummaries: SapSystemConfigSummary[] = [
  {
    systemKey: "s4-dev-300",
    displayName: "S/4HANA DEV 300",
    environment: "development",
    sapVersion: "S/4HANA 1709/2021 DEV mock",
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
    sapVersion: "S/4HANA 1709/2021 TEST mock",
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
];

export const mockLlmProviderSummaries: LlmProviderConfigSummary[] = [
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
    active: true,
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
    active: false,
    lastHealthCheckStatus: "healthy"
  }
];

let activeSapSystemKey = "s4-dev-300";
let activeLlmProviderKey = "anthropic-compatible-default";

const defaultSnapshot = buildSummary();

export function getMockSapSystemSummaries() {
  return mockSapSystemSummaries.map((system) => ({ ...system, active: system.systemKey === activeSapSystemKey }));
}

export function getMockLlmProviderSummaries() {
  return mockLlmProviderSummaries.map((provider) => ({ ...provider, active: provider.llmProviderKey === activeLlmProviderKey }));
}

export function activateMockSapSystem(systemKey: string) {
  if (!mockSapSystemSummaries.some((system) => system.systemKey === systemKey)) return false;
  activeSapSystemKey = systemKey;
  return true;
}

export function activateMockLlmProvider(providerKey: string, modelName?: string) {
  const provider = mockLlmProviderSummaries.find((item) => item.llmProviderKey === providerKey);
  if (!provider) return false;
  activeLlmProviderKey = providerKey;
  if (modelName?.trim()) {
    provider.modelName = modelName.trim();
    provider.modelOptions = Array.from(new Set([...(provider.modelOptions ?? []), provider.modelName]));
  }
  return true;
}

export function updateMockSapSystem(systemKey: string, patch: Partial<SapSystemConfigSummary>) {
  const system = mockSapSystemSummaries.find((item) => item.systemKey === systemKey);
  if (!system) return false;

  const safePatch = { ...patch };
  delete safePatch.systemKey;
  delete safePatch.active;

  Object.assign(system, safePatch);

  if (system.environment === "production") {
    system.writeEnabled = false;
    system.paymentExecutionEnabled = false;
  } else {
    system.paymentExecutionEnabled = false;
  }

  return true;
}

export function updateMockLlmProvider(providerKey: string, patch: Partial<LlmProviderConfigSummary>) {
  const provider = mockLlmProviderSummaries.find((item) => item.llmProviderKey === providerKey);
  if (!provider) return false;

  const safePatch = { ...patch };
  delete safePatch.llmProviderKey;
  delete safePatch.active;

  Object.assign(provider, safePatch);
  if (patch.modelName?.trim()) {
    provider.modelName = patch.modelName.trim();
    provider.modelOptions = Array.from(new Set([...(provider.modelOptions ?? []), provider.modelName]));
  }

  return true;
}

export function getMockPlatformConfigSummary(): PlatformConfigSummary {
  return buildSummary();
}

export function createDefaultPlatformConfigSummary(): PlatformConfigSummary {
  return cloneSummary(defaultSnapshot);
}

export function setMockPlatformConfigSummary(summary: PlatformConfigSummary) {
  const sanitized = platformConfigSummarySchema.parse(summary);
  const sapSystems = sanitized.sapSystems?.length ? sanitized.sapSystems : [sanitized.sapSystem];
  const llmProviders = sanitized.llmProviders?.length ? sanitized.llmProviders : [sanitized.llmProvider];
  activeSapSystemKey = sanitized.activeSapSystemKey ?? sanitized.sapSystem.systemKey;
  activeLlmProviderKey = sanitized.activeLlmProviderKey ?? sanitized.llmProvider.llmProviderKey;
  mockSapSystemSummaries.splice(0, mockSapSystemSummaries.length, ...sapSystems.map((item) => ({ ...item })));
  mockLlmProviderSummaries.splice(0, mockLlmProviderSummaries.length, ...llmProviders.map((item) => ({ ...item })));
}

export function resetMockPlatformConfig() {
  setMockPlatformConfigSummary(defaultSnapshot);
}

function buildSummary(): PlatformConfigSummary {
  const sapSystems = getMockSapSystemSummaries();
  const llmProviders = getMockLlmProviderSummaries();
  const sapSystem = sapSystems.find((system) => system.active) ?? sapSystems[0];
  const llmProvider = llmProviders.find((provider) => provider.active) ?? llmProviders[0];

  return {
    mockMode: sapSystem.useMockTools,
    sapSystem,
    llmProvider,
    activeSapSystemKey: sapSystem.systemKey,
    activeLlmProviderKey: llmProvider.llmProviderKey,
    sapSystems,
    llmProviders
  };
}

function cloneSummary(summary: PlatformConfigSummary) {
  return platformConfigSummarySchema.parse(JSON.parse(JSON.stringify(summary)));
}
