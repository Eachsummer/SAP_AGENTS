import type { AgentKey } from "@sap-agents/shared";

export type AgentSkill = {
  skillKey: string;
  agentKey: AgentKey;
  displayName: string;
  description: string;
  promptRefs: string[];
  schemaRefs: string[];
  allowedTools: string[];
  evalRefs: string[];
};

export type SkillRegistry = {
  list(agentKey?: AgentKey): AgentSkill[];
  maybeGet(agentKey: AgentKey, skillKey: string): AgentSkill | undefined;
  get(agentKey: AgentKey, skillKey: string): AgentSkill;
  listAllowedTools(agentKey: AgentKey, skillKey: string): string[];
};

const rawSapSelectorPattern = /^(BAPI_|RFC_)|\/sap\/bc\/soap\/rfc/i;

export const procureFlowSkills: AgentSkill[] = [
  {
    agentKey: "procure-flow",
    skillKey: "procure-flow.field-extraction",
    displayName: "ProcureFlow 字段抽取",
    description: "把自然语言采购需求整理为 PR/PO/GR/IV/Payment proposal 阶段可校验字段。",
    promptRefs: ["docs/agent/prompting.md#procureflow-field-extraction"],
    schemaRefs: ["packages/shared/src/procure-flow"],
    allowedTools: ["create_purchase_requisition", "create_purchase_order"],
    evalRefs: ["docs/agent/evaluation.md#field-extraction"]
  },
  {
    agentKey: "procure-flow",
    skillKey: "procure-flow.sap-return-explanation",
    displayName: "SAP RETURN 解释",
    description: "把 SAP RETURN 消息翻译为业务用户能理解的结果、风险和下一步建议。",
    promptRefs: ["docs/agent/prompting.md#sap-return-explanation"],
    schemaRefs: ["docs/sap/business-tools.md"],
    allowedTools: ["simulate_goods_receipt", "post_goods_receipt", "verify_invoice", "query_payment_status"],
    evalRefs: ["docs/agent/evaluation.md#sap-return-explanation"]
  },
  {
    agentKey: "procure-flow",
    skillKey: "procure-flow.human-checkpoint-guidance",
    displayName: "人工确认引导",
    description: "为 GR、IV、Payment proposal 等高影响阶段组织确认说明、可修改字段和风险提示。",
    promptRefs: ["docs/agent/prompting.md#human-checkpoint-guidance"],
    schemaRefs: ["docs/platform/human-checkpoints.md"],
    allowedTools: ["simulate_goods_receipt", "post_goods_receipt", "verify_invoice", "create_payment_proposal"],
    evalRefs: ["docs/agent/evaluation.md#human-confirmation"]
  }
];

export function createSkillRegistry(skills: AgentSkill[]): SkillRegistry {
  const sanitizedSkills = skills.map((skill) => ({
    ...skill,
    allowedTools: skill.allowedTools.filter((toolName) => !rawSapSelectorPattern.test(toolName))
  }));

  return {
    list: (agentKey) => sanitizedSkills.filter((skill) => !agentKey || skill.agentKey === agentKey),
    maybeGet: (agentKey, skillKey) =>
      sanitizedSkills.find((skill) => skill.agentKey === agentKey && skill.skillKey === skillKey),
    get: (agentKey, skillKey) => {
      const skill = sanitizedSkills.find((candidate) => candidate.agentKey === agentKey && candidate.skillKey === skillKey);
      if (!skill) {
        throw new Error(`Unknown skill: ${agentKey}/${skillKey}`);
      }
      return skill;
    },
    listAllowedTools: (agentKey, skillKey) => {
      const skill = sanitizedSkills.find((candidate) => candidate.agentKey === agentKey && candidate.skillKey === skillKey);
      return skill?.allowedTools ?? [];
    }
  };
}
