import { describe, expect, it } from "vitest";
import {
  advanceProcureFlowProcess,
  checkProcureFlowStage,
  createInitialProcess,
  createNextProcureFlowStage,
  editProcureFlowStage
} from "../procure-flow.state-machine.js";

const readyMessages = {
  GR: "PO 4500001234 收货，物料 HT-1000，数量 5，工厂 1000，库位 0001",
  IV: "发票 INV-2026-0001，PO 4500001234，金额 6000 CNY，数量 5",
  PAYMENT: "供应商 V1000，金额 6000 CNY"
} as const;

describe("ProcureFlow 5-state machine", () => {
  it.each(["GR", "IV", "PAYMENT"] as const)("checks ready %s input into versioned confirmation", (stage) => {
    let process = createInitialProcess({
      processId: `PF-${stage}`,
      domainAccount: "corp\\lin",
      currentStage: stage,
      message: readyMessages[stage]
    });
    if (stage === "IV") {
      process = editProcureFlowStage(process, { unit: "EA" });
    }

    const checked = checkProcureFlowStage(process);

    expect(checked.currentStatus).toBe("WaitingUser");
    expect(checked.overallStatus).toBe("NeedsConfirmation");
    expect(checked.stages[stage]?.confirmation).toMatchObject({
      status: "pending",
      previewVersion: checked.stages[stage]?.inputVersion
    });
  });

  it("editing a waiting GR returns it to Collecting and clears approval and result state", () => {
    const waiting = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-GR-EDIT",
        domainAccount: "corp\\receiver",
        currentStage: "GR",
        message: readyMessages.GR
      })
    );
    const withStaleResult = {
      ...waiting,
      stages: {
        ...waiting.stages,
        GR: {
          ...waiting.stages.GR!,
          confirmedInputVersion: 0,
          executionKey: "PF-GR-EDIT:GR:0",
          sapResult: { success: true, businessObjectType: "GR" as const, messages: [] }
        }
      }
    };

    const edited = editProcureFlowStage(withStaleResult, { quantity: 4 });

    expect(edited.currentStatus).toBe("Collecting");
    expect(edited.stages.GR?.inputVersion).toBe(1);
    expect(edited.stages.GR?.confirmation).toBeNull();
    expect(edited.stages.GR?.sapResult).toBeNull();
    expect(edited.stages.GR?.executionKey).toBeUndefined();
    expect(edited.stages.GR?.confirmedInputVersion).toBeUndefined();
  });

  it("records the confirmed input version before a high-risk stage runs", () => {
    const waiting = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-GR-CONFIRM",
        domainAccount: "corp\\receiver",
        currentStage: "GR",
        message: readyMessages.GR
      })
    );

    const confirmed = advanceProcureFlowProcess(waiting, {
      type: "USER_CONFIRMED",
      confirmedBy: "corp\\receiver"
    });

    expect(confirmed.currentStatus).toBe("Running");
    expect(confirmed.stages.GR?.confirmedInputVersion).toBe(0);
    expect(confirmed.stages.GR?.executionKey).toBe("PF-GR-CONFIRM:GR:0");
  });

  it("does not accept a SAP result unless the current stage is Running", () => {
    const collecting = createInitialProcess({
      processId: "PF-MISSING",
      domainAccount: "corp\\lin",
      message: "创建采购申请"
    });

    const result = advanceProcureFlowProcess(collecting, {
      type: "SAP_RESULT",
      success: true,
      documentNumber: "1000000010"
    });

    expect(result).toEqual(collecting);
    expect(result.stages.PR?.status).toBe("Collecting");
  });

  it("does not complete a malformed Running stage with missing fields", () => {
    const collecting = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-MISSING-RUNNING",
        domainAccount: "corp\\lin",
        message: "创建采购申请"
      })
    );
    const malformedRunning = {
      ...collecting,
      currentStatus: "Running" as const,
      stages: {
        ...collecting.stages,
        PR: { ...collecting.stages.PR!, status: "Running" as const, selectedTool: "create_purchase_requisition" }
      }
    };

    const result = advanceProcureFlowProcess(malformedRunning, { type: "SAP_RESULT", success: true });

    expect(result).toEqual(malformedRunning);
  });

  it("derives overall status from successful and failed SAP results", () => {
    const prRunning = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-PR-RESULT",
        domainAccount: "corp\\lin",
        message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
      })
    );
    const prDone = advanceProcureFlowProcess(prRunning, { type: "SAP_RESULT", success: true });
    const prError = advanceProcureFlowProcess(prRunning, { type: "SAP_RESULT", success: false });

    expect(prDone.overallStatus).toBe("InProgress");
    expect(prError.overallStatus).toBe("Error");

    const paymentWaiting = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-PAYMENT-RESULT",
        domainAccount: "corp\\finance",
        currentStage: "PAYMENT",
        message: readyMessages.PAYMENT
      })
    );
    const paymentRunning = advanceProcureFlowProcess(paymentWaiting, {
      type: "USER_CONFIRMED",
      confirmedBy: "corp\\finance"
    });
    const paymentDone = advanceProcureFlowProcess(paymentRunning, { type: "SAP_RESULT", success: true });

    expect(paymentDone.overallStatus).toBe("Completed");
  });

  it("creates the next stage as a reviewable Collecting draft", () => {
    const prRunning = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-NEXT",
        domainAccount: "corp\\lin",
        message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
      })
    );
    const prDone = advanceProcureFlowProcess(prRunning, {
      type: "SAP_RESULT",
      success: true,
      documentNumber: "1000000010"
    });

    const next = createNextProcureFlowStage(prDone);

    expect(next.currentStage).toBe("PO");
    expect(next.currentStatus).toBe("Collecting");
    expect(next.overallStatus).toBe("InProgress");
    expect(next.stages.PO).toMatchObject({
      inputVersion: 0,
      confirmation: null,
      sapResult: null,
      input: {
        purchaseRequisitionNumber: "1000000010",
        material: "HT-1000",
        quantity: 5,
        plant: "1000",
        deliveryDate: "2026-06-15"
      }
    });
    expect(next.stages.PO?.selectedTool).toBeUndefined();
  });

  it("does not reopen a completed stage when it is checked again", () => {
    const running = checkProcureFlowStage(
      createInitialProcess({
        processId: "PF-NO-RECHECK",
        domainAccount: "corp\\lin",
        message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
      })
    );
    const done = advanceProcureFlowProcess(running, { type: "SAP_RESULT", success: true });

    expect(checkProcureFlowStage(done)).toEqual(done);
  });
});
