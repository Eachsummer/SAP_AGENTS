import type { PlatformCapabilitiesSummary } from "@sap-agents/shared";

export const seedPlatformCapabilities: PlatformCapabilitiesSummary = {
  overview: {
    registeredAgents: 1,
    registeredSkills: 3,
    exposedMcpTools: 2,
    memoryPolicyStatus: "configured",
    businessToolBoundaryStatus: "enforced"
  },
  agents: [
    {
      agentKey: "procure-flow",
      displayName: "SAP ProcureFlow Agent",
      status: "active",
      defaultStage: "PR",
      stages: ["PR", "PO", "GR", "IV", "PAYMENT"],
      statusModel: ["Collecting", "Checking", "WaitingUser", "Running", "Done", "Error"]
    }
  ],
  skills: [
    {
      agentKey: "procure-flow",
      skillKey: "procure-flow.field-extraction",
      displayName: "ProcureFlow 字段抽取",
      description: "把自然语言采购需求整理为 PR/PO/GR/IV/Payment proposal 阶段可校验字段。",
      allowedTools: ["create_purchase_requisition", "create_purchase_order"],
      evalRefs: ["docs/agent/evaluation.md#field-extraction"]
    },
    {
      agentKey: "procure-flow",
      skillKey: "procure-flow.sap-return-explanation",
      displayName: "SAP RETURN 解释",
      description: "把 SAP RETURN 消息翻译为业务用户能理解的结果、风险和下一步建议。",
      allowedTools: ["simulate_goods_receipt", "post_goods_receipt", "verify_invoice", "query_payment_status"],
      evalRefs: ["docs/agent/evaluation.md#sap-return-explanation"]
    },
    {
      agentKey: "procure-flow",
      skillKey: "procure-flow.human-checkpoint-guidance",
      displayName: "人工确认引导",
      description: "为 GR、IV、Payment proposal 等高影响阶段组织确认说明、可修改字段和风险提示。",
      allowedTools: ["simulate_goods_receipt", "post_goods_receipt", "verify_invoice", "create_payment_proposal"],
      evalRefs: ["docs/agent/evaluation.md#human-confirmation"]
    }
  ],
  memoryPolicies: [
    { type: "process", displayName: "Process Memory", visibility: "llm_allowed", purpose: "恢复流程阶段、已确认字段和下一步建议。" },
    { type: "conversation", displayName: "Conversation Memory", visibility: "redacted_required", purpose: "对话摘要进入 LLM 前必须脱敏。" },
    { type: "user_preference", displayName: "User Preference Memory", visibility: "llm_allowed", purpose: "保存允许范围内的用户默认偏好。" },
    { type: "domain_knowledge", displayName: "Domain Knowledge Memory", visibility: "llm_allowed", purpose: "提供经治理的 SAP 业务解释。" },
    { type: "audit", displayName: "Audit Memory", visibility: "audit_only", purpose: "保留审计证据，不默认进入 prompt。" }
  ],
  mcp: {
    clientAdapterStatus: "planned",
    serverAdapterStatus: "planned",
    exposedTools: [
      {
        name: "post_goods_receipt",
        agentKey: "procure-flow",
        description: "Post a confirmed goods receipt after user review of inventory impact.",
        source: "business_tool",
        riskLevel: "high",
        stage: "GR"
      },
      {
        name: "platform_config_summary",
        description: "查询当前 SAP/LLM 配置摘要，不返回密码或 API Key 明文。",
        source: "platform_query"
      }
    ],
    forbidden: ["raw SAP function selector", "raw SOAP payload control", "secret material", "direct payment execution"]
  },
  businessTools: [
    {
      agentKey: "procure-flow",
      name: "create_purchase_requisition",
      stage: "PR",
      description: "Create a purchase requisition from structured ProcureFlow input.",
      riskLevel: "medium",
      defaultExecution: "auto",
      requiresConfirmationByDefault: false
    },
    {
      agentKey: "procure-flow",
      name: "create_purchase_order",
      stage: "PO",
      description: "Create a purchase order from approved or auto-ready purchase input.",
      riskLevel: "medium",
      defaultExecution: "auto",
      requiresConfirmationByDefault: false
    },
    {
      agentKey: "procure-flow",
      name: "simulate_goods_receipt",
      stage: "GR",
      description: "Prepare a non-posting goods receipt readiness check before inventory update.",
      riskLevel: "medium",
      defaultExecution: "auto",
      requiresConfirmationByDefault: false
    },
    {
      agentKey: "procure-flow",
      name: "post_goods_receipt",
      stage: "GR",
      description: "Post a confirmed goods receipt after user review of inventory impact.",
      riskLevel: "high",
      defaultExecution: "confirm",
      requiresConfirmationByDefault: true
    },
    {
      agentKey: "procure-flow",
      name: "verify_invoice",
      stage: "IV",
      description: "Verify or park an incoming supplier invoice after matching checks.",
      riskLevel: "high",
      defaultExecution: "confirm",
      requiresConfirmationByDefault: true
    },
    {
      agentKey: "procure-flow",
      name: "create_payment_proposal",
      stage: "PAYMENT",
      description: "Create a payment proposal for human review without direct payment execution.",
      riskLevel: "high",
      defaultExecution: "confirm",
      requiresConfirmationByDefault: true
    },
    {
      agentKey: "procure-flow",
      name: "query_payment_status",
      stage: "PAYMENT",
      description: "Query downstream payment proposal or payment status.",
      riskLevel: "low",
      defaultExecution: "auto",
      requiresConfirmationByDefault: false
    }
  ]
};
