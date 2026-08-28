import { describe, expect, it } from "vitest";
import {
  advanceDemoProcessToNextStage,
  applyStageDraftAdjustment,
  createStageDraftDisplay,
  completeCurrentStageForDemo,
  getAiInsight,
  getBusinessErrorSummary,
  getStageDraftFields,
  seedProcess
} from "./procure-flow-data";

describe("ProcureFlow frontend demo flow", () => {
  it("continues from GR to IV and payment proposal/status without real payment execution", () => {
    const grDone = completeCurrentStageForDemo(seedProcess);

    const ivWaiting = advanceDemoProcessToNextStage(grDone);
    expect(ivWaiting.currentStage).toBe("IV");
    expect(ivWaiting.currentStatus).toBe("WaitingUser");
    expect(ivWaiting.stages.IV?.selectedTool).toBe("verify_invoice");
    expect(ivWaiting.stages.IV?.confirmation?.status).toBe("pending");

    const ivDone = completeCurrentStageForDemo(ivWaiting);
    const paymentWaiting = advanceDemoProcessToNextStage(ivDone);
    expect(paymentWaiting.currentStage).toBe("PAYMENT");
    expect(paymentWaiting.currentStatus).toBe("WaitingUser");
    expect(paymentWaiting.stages.PAYMENT?.selectedTool).toBe("create_payment_proposal");

    const paymentDone = completeCurrentStageForDemo(paymentWaiting);
    expect(paymentDone.currentStatus).toBe("Done");
    expect(paymentDone.stages.PAYMENT?.sapResult?.documentNumber).toBe("PAY-PROP-2026-0001");
    expect(paymentDone.stages.PAYMENT?.sapResult?.messages[0]?.message).toContain("Payment proposal/status");
    expect(paymentDone.stages.PAYMENT?.sapResult?.messages[0]?.message).not.toMatch(/paid|executed/i);
  });

  it("keeps local draft display changes separate from business truth", () => {
    const originalStatus = seedProcess.stages.GR?.status;
    const originalPreview = seedProcess.stages.GR?.confirmation?.preview;
    const originalResult = seedProcess.stages.GR?.sapResult;
    const adjusted = applyStageDraftAdjustment(seedProcess, "GR", { quantity: 3, storageLocation: "0002" });

    expect(adjusted.stages.GR?.input).toMatchObject({ quantity: 3, storageLocation: "0002" });
    expect(adjusted.stages.GR?.status).toBe(originalStatus);
    expect(adjusted.stages.GR?.confirmation?.preview).toEqual(originalPreview);
    expect(adjusted.stages.GR?.sapResult).toEqual(originalResult);
    expect(adjusted.context.stageAdjustments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stage: "GR",
          fields: expect.objectContaining({ quantity: 3, storageLocation: "0002" }),
          updatedBy: "corp\\demo.user"
        })
      ])
    );
  });

  it("keeps unsaved draft display data from manufacturing workflow state", () => {
    const processBeforeEditing = structuredClone(seedProcess);
    const displayDraft = createStageDraftDisplay(seedProcess, "GR", {
      quantity: 2,
      storageLocation: "0003"
    });

    expect(displayDraft).toMatchObject({ quantity: 2, storageLocation: "0003" });
    expect(seedProcess).toEqual(processBeforeEditing);
    expect(seedProcess.currentStatus).toBe("WaitingUser");
    expect(seedProcess.stages.GR?.status).toBe("WaitingUser");
    expect(seedProcess.stages.GR?.sapResult).toBeNull();
    expect(seedProcess.stages.GR?.confirmation?.preview).toEqual(
      processBeforeEditing.stages.GR?.confirmation?.preview
    );
    expect(seedProcess.stages.GR?.inputVersion).toBe(
      processBeforeEditing.stages.GR?.inputVersion
    );
  });

  it("describes stage-specific editable fields and AI next actions", () => {
    expect(getStageDraftFields("PR").map((field) => field.key)).toContain("quantity");
    expect(getStageDraftFields("IV").map((field) => field.key)).toContain("taxAmount");
    expect(getStageDraftFields("PAYMENT").map((field) => field.key)).toContain("proposalAmount");

    const insight = getAiInsight(seedProcess);
    expect(insight.completed).toContain("已整理关键业务信息");
    expect(JSON.stringify(insight)).not.toContain("create_purchase_requisition");
    expect(JSON.stringify(insight)).not.toMatch(/BAPI_|RFC_/);
    expect(JSON.stringify(insight)).not.toContain("RETURN");
    expect(insight.waitingForUser).toContain("需要人工确认库存影响");
    expect(insight.nextAction).toContain("确认或调整收货草稿");
    expect(JSON.stringify(getStageDraftFields("PAYMENT"))).not.toMatch(/真实付款执行|直接付款执行|付款已执行/);
  });

  it("sanitizes raw SAP errors for the ordinary business view", () => {
    const process = structuredClone(seedProcess);
    process.currentStatus = "Error";
    process.stages.GR!.status = "Error";
    process.stages.GR!.sapResult = {
      success: false,
      businessObjectType: "GR",
      messages: [{ type: "E", message: "BAPI_GOODSMVT_CREATE RFC authorization failed for client 300" }]
    };

    const summary = getBusinessErrorSummary(process);
    expect(summary).toContain("权限");
    expect(summary).not.toMatch(/BAPI_|RFC|client 300/i);
  });
});
