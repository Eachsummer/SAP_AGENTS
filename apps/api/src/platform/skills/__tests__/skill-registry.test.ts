import { describe, expect, it } from "vitest";

import { createSkillRegistry, procureFlowSkills } from "../skill-registry.js";

describe("Skill Registry", () => {
  it("registers and resolves ProcureFlow skills by agent key and skill key", () => {
    const registry = createSkillRegistry(procureFlowSkills);

    const skill = registry.get("procure-flow", "procure-flow.field-extraction");

    expect(skill.displayName).toBe("ProcureFlow 字段抽取");
    expect(skill.allowedTools).toContain("create_purchase_requisition");
  });

  it("keeps skills separate from raw BAPI/RFC selectors", () => {
    const registry = createSkillRegistry(procureFlowSkills);

    const toolNames = registry.listAllowedTools("procure-flow", "procure-flow.field-extraction");

    expect(toolNames.join(" ")).not.toMatch(/BAPI_|RFC_|\/sap\/bc\/soap\/rfc/i);
  });
});
