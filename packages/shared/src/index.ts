import { z } from "zod";

export const procureFlowStages = ["PR", "PO", "GR", "IV", "PAYMENT"] as const;
export const agentStatuses = ["Collecting", "Checking", "WaitingUser", "Running", "Done", "Error"] as const;
export const agentOverallStatuses = [
  "Draft",
  "NeedsInput",
  "NeedsConfirmation",
  "InProgress",
  "Completed",
  "Error"
] as const;
export const procureFlowStatuses = agentStatuses;
export const platformUserRoles = ["admin", "user"] as const;

export const platformUserSchema = z.object({
  id: z.string(),
  domainAccount: z.string(),
  displayName: z.string(),
  initials: z.string(),
  role: z.enum(platformUserRoles),
  roleLabel: z.string(),
  allowedRoutes: z.array(z.string()),
  allowedActions: z.array(z.string())
});

export const platformSessionSchema = z.object({
  user: platformUserSchema,
  issuedAt: z.string(),
  expiresAt: z.string()
});

export const mockPlatformUsers = [
  {
    id: "admin",
    domainAccount: "corp\\platform.admin",
    displayName: "平台管理员",
    initials: "PA",
    role: "admin",
    roleLabel: "管理员",
    allowedRoutes: ["/", "/agents/procure-flow", "/processes", "/admin", "/admin/platform-capabilities", "/sap-results"],
    allowedActions: [
      "agent.process.create",
      "agent.process.confirm",
      "platform.config.view",
      "platform.config.activate",
      "platform.capabilities.view",
      "sap.integration.prepare"
    ]
  },
  {
    id: "user",
    domainAccount: "corp\\procure.user",
    displayName: "采购业务用户",
    initials: "PU",
    role: "user",
    roleLabel: "普通用户",
    allowedRoutes: ["/", "/agents/procure-flow", "/processes", "/sap-results"],
    allowedActions: ["agent.process.create", "agent.process.confirm", "agent.process.view", "sap.result.view"]
  }
] as const satisfies readonly z.infer<typeof platformUserSchema>[];

export const sapReturnMessageSchema = z.object({
  type: z.string(),
  id: z.string().optional(),
  number: z.string().optional(),
  message: z.string()
});

export const sapActionResultSchema = z.object({
  success: z.boolean(),
  businessObjectType: z.enum(["PR", "PO", "GR", "INVOICE", "PAYMENT"]),
  documentNumber: z.string().optional(),
  documentYear: z.string().optional(),
  messages: z.array(sapReturnMessageSchema),
  raw: z.unknown().optional()
});

export const humanConfirmationSchema = z.object({
  status: z.enum(["pending", "confirmed", "rejected"]),
  requiredReason: z.string(),
  previewVersion: z.number().int().nonnegative(),
  preview: z.record(z.unknown()),
  confirmedBy: z.string().optional(),
  confirmedAt: z.string().optional(),
  comment: z.string().optional()
});

export const validationResultSchema = z.object({
  ready: z.boolean(),
  missingFields: z.array(z.string()),
  warnings: z.array(z.string()),
  requiresConfirmation: z.boolean(),
  confirmationReason: z.string().optional(),
  preview: z.record(z.unknown())
});

export const sapSystemConfigSummarySchema = z.object({
  systemKey: z.string(),
  displayName: z.string(),
  environment: z.string(),
  sapVersion: z.string().optional(),
  systemId: z.string().optional(),
  client: z.string(),
  baseUrl: z.string().optional(),
  soapRfcPath: z.string(),
  useMockTools: z.boolean(),
  writeEnabled: z.boolean(),
  paymentExecutionEnabled: z.boolean(),
  accountLabel: z.string().optional(),
  credentialRef: z.string(),
  allowedBapis: z.array(z.string()).optional(),
  active: z.boolean().optional(),
  lastHealthCheckStatus: z.enum(["healthy", "warning", "error", "unknown"]),
  lastHealthCheckAt: z.string().optional()
});

export const llmProviderConfigSummarySchema = z.object({
  llmProviderKey: z.string(),
  displayName: z.string(),
  environment: z.string(),
  providerType: z.string(),
  baseUrl: z.string().optional(),
  modelName: z.string(),
  modelOptions: z.array(z.string()).optional(),
  apiKeyRef: z.string(),
  allowedUseCases: z.array(z.string()),
  active: z.boolean().optional(),
  lastHealthCheckStatus: z.enum(["healthy", "warning", "error", "unknown"]),
  lastHealthCheckAt: z.string().optional()
});

export const platformConfigSummarySchema = z.object({
  mockMode: z.boolean(),
  sapSystem: sapSystemConfigSummarySchema,
  llmProvider: llmProviderConfigSummarySchema,
  activeSapSystemKey: z.string().optional(),
  activeLlmProviderKey: z.string().optional(),
  sapSystems: z.array(sapSystemConfigSummarySchema).optional(),
  llmProviders: z.array(llmProviderConfigSummarySchema).optional()
});

export const platformCapabilityAgentSchema = z.object({
  agentKey: z.string(),
  displayName: z.string(),
  status: z.enum(["active", "planned", "disabled"]),
  defaultStage: z.string(),
  stages: z.array(z.string()),
  statusModel: z.array(z.string())
});

export const platformCapabilitySkillSchema = z.object({
  agentKey: z.string(),
  skillKey: z.string(),
  displayName: z.string(),
  description: z.string(),
  allowedTools: z.array(z.string()),
  evalRefs: z.array(z.string())
});

export const platformMemoryPolicySchema = z.object({
  type: z.enum(["process", "conversation", "user_preference", "domain_knowledge", "audit"]),
  displayName: z.string(),
  visibility: z.enum(["llm_allowed", "redacted_required", "audit_only"]),
  purpose: z.string()
});

export const platformMcpToolDescriptorSchema = z.object({
  name: z.string(),
  agentKey: z.string().optional(),
  source: z.enum(["business_tool", "platform_query"]),
  description: z.string(),
  riskLevel: z.string().optional(),
  stage: z.string().optional()
});

export const platformMcpSummarySchema = z.object({
  clientAdapterStatus: z.enum(["planned", "disabled", "safe_exposure_enabled"]),
  serverAdapterStatus: z.enum(["planned", "disabled", "safe_exposure_enabled"]),
  exposedTools: z.array(platformMcpToolDescriptorSchema),
  forbidden: z.array(z.string())
});

export const platformBusinessToolSummarySchema = z.object({
  agentKey: z.string(),
  name: z.string(),
  stage: z.string(),
  description: z.string(),
  riskLevel: z.enum(["low", "medium", "high"]),
  defaultExecution: z.enum(["auto", "confirm", "simulate_then_confirm"]),
  requiresConfirmationByDefault: z.boolean()
});

export const platformCapabilitiesSummarySchema = z.object({
  overview: z.object({
    registeredAgents: z.number(),
    registeredSkills: z.number(),
    exposedMcpTools: z.number(),
    memoryPolicyStatus: z.string(),
    businessToolBoundaryStatus: z.string()
  }),
  agents: z.array(platformCapabilityAgentSchema),
  skills: z.array(platformCapabilitySkillSchema),
  memoryPolicies: z.array(platformMemoryPolicySchema),
  mcp: platformMcpSummarySchema,
  businessTools: z.array(platformBusinessToolSummarySchema)
});

export const auditEventSchema = z.object({
  processId: z.string(),
  agentKey: z.string(),
  action: z.string(),
  actor: z.string().optional(),
  occurredAt: z.string(),
  metadata: z.record(z.unknown()).optional()
});

export const pendingProcessTaskSchema = z.object({
  processId: z.string(),
  agentKey: z.string(),
  title: z.string(),
  stage: z.string(),
  reason: z.string(),
  assignee: z.string(),
  updatedAt: z.string()
});

export const agentConversationMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "agent"]),
  text: z.string(),
  createdAt: z.string()
});

export const agentStageSchema = z.object({
  stage: z.string(),
  status: z.enum(agentStatuses),
  inputVersion: z.number().int().nonnegative(),
  confirmedInputVersion: z.number().int().nonnegative().optional(),
  executionKey: z.string().optional(),
  input: z.record(z.unknown()),
  missingFields: z.array(z.string()).default([]),
  selectedTool: z.string().optional(),
  validation: validationResultSchema.nullable(),
  confirmation: humanConfirmationSchema.nullable(),
  sapResult: sapActionResultSchema.nullable()
});

export const agentProcessSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(0),
  agentKey: z.string(),
  agentDisplayName: z.string(),
  requester: z.object({
    domainAccount: z.string(),
    sapUser: z.string().optional()
  }),
  userMessage: z.string().optional(),
  currentStage: z.string(),
  currentStatus: z.enum(agentStatuses),
  overallStatus: z.enum(agentOverallStatuses),
  stages: z.record(agentStageSchema),
  context: z.record(z.unknown()),
  conversationMessages: z.array(agentConversationMessageSchema).default([]),
  pendingQuestion: z.string().optional(),
  pendingConfirmation: humanConfirmationSchema.optional(),
  auditLog: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string()
});

export const procureFlowStageSchema = z.object({
  stage: z.enum(procureFlowStages),
  status: z.enum(agentStatuses),
  inputVersion: z.number().int().nonnegative(),
  confirmedInputVersion: z.number().int().nonnegative().optional(),
  executionKey: z.string().optional(),
  input: z.record(z.unknown()),
  missingFields: z.array(z.string()).default([]),
  selectedTool: z.string().optional(),
  validation: validationResultSchema.nullable(),
  confirmation: humanConfirmationSchema.nullable(),
  sapResult: sapActionResultSchema.nullable()
});

export const procureFlowProcessSchema = z.object({
  id: z.string(),
  revision: z.number().int().nonnegative().default(0),
  agentKey: z.literal("procure-flow"),
  agentDisplayName: z.literal("SAP ProcureFlow Agent"),
  requester: z.object({
    domainAccount: z.string(),
    sapUser: z.string().optional()
  }),
  userMessage: z.string().optional(),
  currentStage: z.enum(procureFlowStages),
  currentStatus: z.enum(procureFlowStatuses),
  overallStatus: z.enum(agentOverallStatuses),
  stages: z
    .object({
      PR: procureFlowStageSchema,
      PO: procureFlowStageSchema,
      GR: procureFlowStageSchema,
      IV: procureFlowStageSchema,
      PAYMENT: procureFlowStageSchema
    })
    .partial(),
  context: z.record(z.unknown()),
  conversationMessages: z.array(agentConversationMessageSchema).default([]),
  pendingQuestion: z.string().optional(),
  pendingConfirmation: humanConfirmationSchema.optional(),
  auditLog: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string()
});

export type AgentKey = string;
export type AgentStageName = string;
export type AgentStatus = z.infer<typeof agentProcessSchema>["currentStatus"];
export type AgentOverallStatus = z.infer<typeof agentProcessSchema>["overallStatus"];
export type PlatformUserRole = z.infer<typeof platformUserSchema>["role"];
export type PlatformUser = z.infer<typeof platformUserSchema>;
export type PlatformSession = z.infer<typeof platformSessionSchema>;
export type AgentStage = z.infer<typeof agentStageSchema>;
export type AgentProcess = z.infer<typeof agentProcessSchema>;
export type ProcureFlowStageName = z.infer<typeof procureFlowStageSchema>["stage"];
export type ProcureFlowStatus = AgentStatus;
export type SapReturnMessage = z.infer<typeof sapReturnMessageSchema>;
export type SapActionResult = z.infer<typeof sapActionResultSchema>;
export type HumanConfirmation = z.infer<typeof humanConfirmationSchema>;
export type ValidationResult = z.infer<typeof validationResultSchema>;
export type SapSystemConfigSummary = z.infer<typeof sapSystemConfigSummarySchema>;
export type LlmProviderConfigSummary = z.infer<typeof llmProviderConfigSummarySchema>;
export type PlatformConfigSummary = z.infer<typeof platformConfigSummarySchema>;
export type PlatformCapabilitiesSummary = z.infer<typeof platformCapabilitiesSummarySchema>;
export type PlatformCapabilityAgent = z.infer<typeof platformCapabilityAgentSchema>;
export type PlatformCapabilitySkill = z.infer<typeof platformCapabilitySkillSchema>;
export type PlatformMemoryPolicy = z.infer<typeof platformMemoryPolicySchema>;
export type PlatformMcpSummary = z.infer<typeof platformMcpSummarySchema>;
export type PlatformBusinessToolSummary = z.infer<typeof platformBusinessToolSummarySchema>;
export type PlatformAuditEvent = z.infer<typeof auditEventSchema>;
export type PendingProcessTask = z.infer<typeof pendingProcessTaskSchema>;
export type AgentConversationMessage = z.infer<typeof agentConversationMessageSchema>;
export type ProcureFlowStage = z.infer<typeof procureFlowStageSchema>;
export type ProcureFlowProcess = z.infer<typeof procureFlowProcessSchema>;

export type RiskLevel = "low" | "medium" | "high";
export type DefaultExecution = "auto" | "confirm" | "simulate_then_confirm";

export type AgentEvent =
  | { type: "USER_MESSAGE"; message?: string }
  | { type: "USER_CONFIRMED"; confirmedBy: string; comment?: string }
  | { type: "USER_EDITED"; input: Record<string, unknown> }
  | { type: "SAP_RESULT"; success: boolean; documentNumber?: string; result?: SapActionResult };

export type AgentDefinition<Process extends { id: string } = AgentProcess> = {
  agentKey: AgentKey;
  displayName: string;
  stages: readonly AgentStageName[];
  defaultStage: AgentStageName;
  statusModel: readonly AgentStatus[];
  createInitialProcess(input: {
    processId: string;
    domainAccount: string;
    message: string;
    currentStage?: AgentStageName;
  }): Process;
  advanceProcess(process: Process, event: AgentEvent): Process;
};

export type HumanConfirmationPolicy = {
  agentKey: AgentKey;
  highRiskStages: readonly AgentStageName[];
  defaultRequired(stage: AgentStageName, toolName?: string): boolean;
};

export type ToolContext = {
  processId: string;
  domainAccount: string;
  sapUser?: string;
  sapSystemId: string;
  sapClient: string;
  sapSystem?: SapSystemConfigSummary;
  llmProvider?: LlmProviderConfigSummary;
  mockMode?: boolean;
  writeEnabled?: boolean;
  paymentExecutionEnabled?: boolean;
  sapExecutor?: {
    call(params: { functionName: string; payload: Record<string, unknown>; commit?: boolean }): Promise<SapActionResult>;
  };
  confirmedBy?: string;
  dryRun?: boolean;
};

export type ToolCheckResult = ValidationResult;

export type BusinessTool<Input, Output> = {
  agentKey: AgentKey;
  name: string;
  stage: AgentStageName;
  description: string;
  riskLevel: RiskLevel;
  defaultExecution: DefaultExecution;
  check(input: Input, ctx: ToolContext): Promise<ToolCheckResult>;
  execute(input: Input, ctx: ToolContext): Promise<Output>;
};

export type SapBusinessTool<Input, Output> = BusinessTool<Input, Output>;

export type ToolRegistryEntry<Input = Record<string, unknown>, Output = SapActionResult> = BusinessTool<Input, Output>;
