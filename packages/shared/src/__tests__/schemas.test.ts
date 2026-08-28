import { describe, expect, it } from "vitest";
import {
  agentConversationMessageSchema,
  agentProcessSchema,
  agentStageSchema,
  humanConfirmationSchema,
  llmProviderConfigSummarySchema,
  pendingProcessTaskSchema,
  platformConfigSummarySchema,
  platformSessionSchema,
  procureFlowProcessSchema,
  procureFlowStageSchema,
  sapSystemConfigSummarySchema
} from "../index.js";

describe("shared ProcureFlow schemas", () => {
  it("requires an explicit expiry for platform sessions", () => {
    const session = {
      user: {
        id: "user",
        domainAccount: "corp\\user",
        displayName: "User",
        initials: "U",
        role: "user",
        roleLabel: "普通用户",
        allowedRoutes: ["/"],
        allowedActions: []
      },
      issuedAt: "2026-08-05T00:00:00.000Z"
    };

    expect(platformSessionSchema.safeParse(session).success).toBe(false);
    expect(
      platformSessionSchema.parse({ ...session, expiresAt: "2026-08-05T12:00:00.000Z" }).expiresAt
    ).toBe("2026-08-05T12:00:00.000Z");
  });

  it("accepts the 5-state model for every ProcureFlow stage", () => {
    const stage = procureFlowStageSchema.parse({
      stage: "GR",
      status: "WaitingUser",
      inputVersion: 0,
      input: { purchaseOrderNumber: "4500001234" },
      validation: null,
      confirmation: {
        status: "pending",
        requiredReason: "GR affects inventory and needs user responsibility confirmation",
        previewVersion: 0,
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
        overallStatus: "Draft",
        stages: {},
        context: {},
        auditLog: [],
        createdAt: "2026-06-04T00:00:00.000Z",
        updatedAt: "2026-06-04T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("keeps ProcureFlow overallStatus independent from the current stage status", () => {
    const process = procureFlowProcessSchema.parse({
      id: "PF-2",
      agentKey: "procure-flow",
      agentDisplayName: "SAP ProcureFlow Agent",
      requester: { domainAccount: "corp\\lin" },
      currentStage: "PR",
      currentStatus: "Collecting",
      overallStatus: "Completed",
      stages: {
        PR: {
          stage: "PR",
          status: "Collecting",
          inputVersion: 0,
          input: {},
          validation: null,
          confirmation: null,
          sapResult: null
        }
      },
      context: {},
      auditLog: [],
      createdAt: "2026-06-04T00:00:00.000Z",
      updatedAt: "2026-06-04T00:00:00.000Z"
    });

    expect(process.currentStatus).toBe("Collecting");
    expect(process.overallStatus).toBe("Completed");
    expect(process.revision).toBe(0);
    expect(process.conversationMessages).toEqual([]);
  });

  it("defaults process revisions to zero and rejects invalid revisions", () => {
    const process = {
      id: "PF-REVISION",
      agentKey: "procure-flow" as const,
      agentDisplayName: "SAP ProcureFlow Agent" as const,
      requester: { domainAccount: "corp\\lin" },
      currentStage: "PR" as const,
      currentStatus: "Collecting" as const,
      overallStatus: "Draft" as const,
      stages: {},
      context: {},
      auditLog: [],
      createdAt: "2026-06-04T00:00:00.000Z",
      updatedAt: "2026-06-04T00:00:00.000Z"
    };

    expect(agentProcessSchema.parse(process).revision).toBe(0);
    expect(procureFlowProcessSchema.parse(process).revision).toBe(0);
    expect(procureFlowProcessSchema.safeParse({ ...process, revision: -1 }).success).toBe(false);
    expect(procureFlowProcessSchema.safeParse({ ...process, revision: 1.5 }).success).toBe(false);
  });

  it("requires a nonnegative previewVersion for human confirmations", () => {
    const confirmation = {
      status: "pending",
      requiredReason: "Review the SAP write preview",
      preview: { quantity: 100 }
    };

    expect(humanConfirmationSchema.safeParse(confirmation).success).toBe(false);
    expect(humanConfirmationSchema.safeParse({ ...confirmation, previewVersion: -1 }).success).toBe(false);
    expect(humanConfirmationSchema.parse({ ...confirmation, previewVersion: 0 }).previewVersion).toBe(0);
  });

  it("accepts version metadata on generic and ProcureFlow stages", () => {
    const stage = {
      status: "Running",
      inputVersion: 0,
      confirmedInputVersion: 0,
      executionKey: "PF-3:GR:0",
      input: {},
      validation: null,
      confirmation: null,
      sapResult: null
    };

    expect(agentStageSchema.parse({ ...stage, stage: "custom-stage" }).inputVersion).toBe(0);
    expect(procureFlowStageSchema.parse({ ...stage, stage: "GR" }).confirmedInputVersion).toBe(0);
    expect(agentStageSchema.safeParse({ ...stage, stage: "custom-stage", inputVersion: -1 }).success).toBe(false);
  });

  it("accepts generic process conversations and pending process tasks", () => {
    const message = agentConversationMessageSchema.parse({
      id: "MSG-1",
      role: "agent",
      text: "Please confirm the goods receipt preview.",
      createdAt: "2026-06-04T00:01:00.000Z"
    });
    const processInput = {
      id: "AP-1",
      agentKey: "procure-flow",
      agentDisplayName: "SAP ProcureFlow Agent",
      requester: { domainAccount: "corp\\lin" },
      currentStage: "GR",
      currentStatus: "WaitingUser",
      overallStatus: "NeedsConfirmation",
      stages: {},
      context: {},
      auditLog: [],
      createdAt: "2026-06-04T00:00:00.000Z",
      updatedAt: "2026-06-04T00:01:00.000Z"
    };
    const process = agentProcessSchema.parse(processInput);
    const processWithConversation = agentProcessSchema.parse({
      ...processInput,
      conversationMessages: [message]
    });
    const task = pendingProcessTaskSchema.parse({
      processId: process.id,
      agentKey: process.agentKey,
      title: "Confirm goods receipt",
      stage: process.currentStage,
      reason: "Goods receipt changes inventory",
      assignee: "corp\\lin",
      updatedAt: process.updatedAt
    });

    expect(process.conversationMessages).toEqual([]);
    expect(processWithConversation.conversationMessages).toEqual([message]);
    expect(task.stage).toBe("GR");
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
