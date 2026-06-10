import { describe, expect, it } from "vitest";
import { createInitialProcess, advanceProcureFlowProcess, createNextProcureFlowStage } from "../procure-flow.state-machine.js";

describe("ProcureFlow 5-state machine", () => {
  it("keeps a stage in Collecting when required PR fields are missing", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-1",
      domainAccount: "corp\\lin",
      message: "帮我创建一个采购申请"
    });

    const next = advanceProcureFlowProcess(process, { type: "USER_MESSAGE", message: "帮我创建一个采购申请" });

    expect(next.currentStage).toBe("PR");
    expect(next.currentStatus).toBe("Collecting");
    expect(next.stages.PR?.missingFields).toContain("material");
  });

  it("routes PR to Running when required fields are ready and no confirmation is needed", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-2",
      domainAccount: "corp\\lin",
      message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
    });

    const next = advanceProcureFlowProcess(process, { type: "USER_MESSAGE", message: process.userMessage });

    expect(next.currentStage).toBe("PR");
    expect(next.currentStatus).toBe("Running");
    expect(next.stages.PR?.selectedTool).toBe("create_purchase_requisition");
  });

  it("routes GR to WaitingUser because goods receipt affects inventory", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-3",
      domainAccount: "corp\\lin",
      currentStage: "GR",
      message: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001"
    });

    const next = advanceProcureFlowProcess(process, { type: "USER_MESSAGE", message: process.userMessage });

    expect(next.currentStage).toBe("GR");
    expect(next.currentStatus).toBe("WaitingUser");
    expect(next.stages.GR?.confirmation?.requiredReason).toContain("inventory");
  });

  it("derives the next stage input after a completed PR", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-4",
      domainAccount: "corp\\lin",
      message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
    });
    const running = advanceProcureFlowProcess(process, { type: "USER_MESSAGE", message: process.userMessage });
    const done = advanceProcureFlowProcess(running, { type: "SAP_RESULT", success: true, documentNumber: "1000000010" });

    const next = createNextProcureFlowStage(done);

    expect(next.currentStage).toBe("PO");
    expect(next.currentStatus).toBe("Running");
    expect(next.stages.PO?.input).toMatchObject({
      purchaseRequisitionNumber: "1000000010",
      vendor: "V1000",
      material: "HT-1000",
      quantity: 5,
      plant: "1000"
    });
  });

  it("ignores confirmation when the current stage is not waiting for user confirmation", () => {
    const process = createInitialProcess({
      processId: "PF-DEV-5",
      domainAccount: "corp\\lin",
      message: "帮我创建一个采购申请"
    });

    const next = advanceProcureFlowProcess(process, { type: "USER_CONFIRMED", confirmedBy: "corp\\lin" });

    expect(next.currentStage).toBe("PR");
    expect(next.currentStatus).toBe("Collecting");
    expect(next.stages.PR?.confirmation).toBeNull();
  });
});
