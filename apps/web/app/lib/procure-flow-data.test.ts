import { describe, expect, it } from "vitest";
import {
  advanceDemoProcessToNextStage,
  applyStageDraftAdjustment,
  completeCurrentStageForDemo,
  getAiInsight,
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

  it("updates stage draft fields and confirmation preview locally", () => {
    const adjusted = applyStageDraftAdjustment(seedProcess, "GR", { quantity: 3, storageLocation: "0002" });

    expect(adjusted.stages.GR?.input).toMatchObject({ quantity: 3, storageLocation: "0002" });
    expect(adjusted.stages.GR?.confirmation?.preview).toMatchObject({ quantity: 3, storageLocation: "0002" });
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

  it("describes stage-specific editable fields and AI next actions", () => {
    expect(getStageDraftFields("PR").map((field) => field.key)).toContain("quantity");
    expect(getStageDraftFields("IV").map((field) => field.key)).toContain("taxAmount");
    expect(getStageDraftFields("PAYMENT").map((field) => field.key)).toContain("proposalAmount");

    const insight = getAiInsight(seedProcess);
    expect(insight.completed).toContain("已抽取关键业务字段");
    expect(insight.waitingForUser).toContain("需要人工确认库存影响");
    expect(insight.nextAction).toContain("确认或调整收货草稿");
    expect(JSON.stringify(getStageDraftFields("PAYMENT"))).not.toMatch(/真实付款执行|直接付款执行|付款已执行/);
  });
});
