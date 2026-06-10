import { describe, expect, it } from "vitest";
import { advanceProcureFlowProcess, createInitialProcess } from "../procure-flow.state-machine.js";

describe("ProcureFlow 5-state machine", () => {
  it("routes ready PR input to Running before SAP tool execution", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-1",
      domainAccount: "corp\\lin",
      message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
    });

    const next = advanceProcureFlowProcess(process, { type: "USER_MESSAGE", message: process.userMessage });

    expect(next.id).toMatch(/^PF-/);
    expect(next.currentStage).toBe("PR");
    expect(next.currentStatus).toBe("Running");
    expect(next.stages.PR?.selectedTool).toBe("create_purchase_requisition");
  });
});
