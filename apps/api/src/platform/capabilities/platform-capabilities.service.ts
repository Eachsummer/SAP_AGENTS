import { Injectable } from "@nestjs/common";
import type { PlatformBusinessToolSummary, PlatformCapabilitiesSummary, PlatformMemoryPolicy } from "@sap-agents/shared";
import { procureFlowAgentDefinition } from "../../procure-flow/procure-flow.definition.js";
import { sapBusinessTools } from "../../sap/sap-tools.registry.js";
import { createMcpAdapter } from "../mcp/mcp-adapter.js";
import { createSkillRegistry, procureFlowSkills } from "../skills/skill-registry.js";

const safeToolDescriptions: Record<string, string> = {
  create_purchase_requisition: "Create a purchase requisition from structured ProcureFlow input.",
  create_purchase_order: "Create a purchase order from approved or auto-ready purchase input.",
  simulate_goods_receipt: "Prepare a non-posting goods receipt readiness check before inventory update.",
  post_goods_receipt: "Post a confirmed goods receipt after user review of inventory impact.",
  verify_invoice: "Verify or park an incoming supplier invoice after matching checks.",
  create_payment_proposal: "Create a payment proposal for human review without direct payment execution.",
  query_payment_status: "Query downstream payment proposal or payment status."
};

const memoryPolicies: PlatformMemoryPolicy[] = [
  {
    type: "process",
    displayName: "Process Memory",
    visibility: "llm_allowed",
    purpose: "恢复流程阶段、已确认字段和下一步建议。"
  },
  {
    type: "conversation",
    displayName: "Conversation Memory",
    visibility: "redacted_required",
    purpose: "保留对话摘要，进入 LLM 前必须脱敏和摘要。"
  },
  {
    type: "user_preference",
    displayName: "User Preference Memory",
    visibility: "llm_allowed",
    purpose: "保存允许范围内的用户默认组织、语言和展示偏好。"
  },
  {
    type: "domain_knowledge",
    displayName: "Domain Knowledge Memory",
    visibility: "llm_allowed",
    purpose: "提供经治理的 SAP 业务解释和流程知识。"
  },
  {
    type: "audit",
    displayName: "Audit Memory",
    visibility: "audit_only",
    purpose: "保留审计证据，不默认进入 LLM prompt。"
  }
];

@Injectable()
export class PlatformCapabilitiesService {
  private readonly skillRegistry = createSkillRegistry(procureFlowSkills);

  getSummary(): PlatformCapabilitiesSummary {
    const businessTools = this.getBusinessTools();
    const mcp = this.getMcp();
    const skills = this.getSkills();
    const agents = this.getAgents();

    return {
      overview: {
        registeredAgents: agents.length,
        registeredSkills: skills.length,
        exposedMcpTools: mcp.exposedTools.length,
        memoryPolicyStatus: "configured",
        businessToolBoundaryStatus: "enforced"
      },
      agents,
      skills,
      memoryPolicies,
      mcp,
      businessTools
    };
  }

  getSkills() {
    return this.skillRegistry.list().map((skill) => ({
      agentKey: skill.agentKey,
      skillKey: skill.skillKey,
      displayName: skill.displayName,
      description: skill.description,
      allowedTools: skill.allowedTools,
      evalRefs: skill.evalRefs
    }));
  }

  getMcp() {
    const adapter = createMcpAdapter({
      businessTools: this.getBusinessTools().map((tool) => ({
        agentKey: tool.agentKey,
        name: tool.name,
        stage: tool.stage,
        riskLevel: tool.riskLevel,
        defaultExecution: tool.defaultExecution,
        description: tool.description
      })),
      policy: {
        exposeBusinessTools: true,
        exposeConfigSummary: true,
        exposeProcessQuery: true,
        exposeAuditQuery: true
      }
    });

    return {
      clientAdapterStatus: "planned" as const,
      serverAdapterStatus: "planned" as const,
      exposedTools: adapter.listTools("procure-flow"),
      forbidden: ["raw SAP function selector", "raw SOAP payload control", "secret material", "direct payment execution"]
    };
  }

  getMemoryPolicy() {
    return memoryPolicies;
  }

  getBusinessTools(): PlatformBusinessToolSummary[] {
    return sapBusinessTools.map((tool) => ({
      agentKey: tool.agentKey,
      name: tool.name,
      stage: tool.stage,
      description: safeToolDescriptions[tool.name] ?? "Approved SAP business action.",
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      requiresConfirmationByDefault: tool.defaultExecution !== "auto"
    }));
  }

  private getAgents() {
    return [
      {
        agentKey: procureFlowAgentDefinition.agentKey,
        displayName: procureFlowAgentDefinition.displayName,
        status: "active" as const,
        defaultStage: procureFlowAgentDefinition.defaultStage,
        stages: [...procureFlowAgentDefinition.stages],
        statusModel: [...procureFlowAgentDefinition.statusModel]
      }
    ];
  }
}
