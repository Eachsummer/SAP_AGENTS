import { describe, expect, it } from "vitest";
import type { ProcureFlowProcess } from "@sap-agents/shared";
import { seedProcess } from "./procure-flow-data";
import { deriveWorkbenchPanel, getPrimaryAction } from "./procure-flow-workbench-state";

function processWith(patch: Partial<ProcureFlowProcess>): ProcureFlowProcess {
  return { ...seedProcess, ...patch };
}

describe("ProcureFlow workbench state", () => {
  it("shows the empty panel when no process is selected", () => {
    expect(deriveWorkbenchPanel(null)).toBe("empty");
  });

  it("opens confirmation for WaitingUser", () => {
    expect(deriveWorkbenchPanel(processWith({ currentStatus: "WaitingUser" }))).toBe("confirm");
  });

  it("does not confuse a completed stage with process completion", () => {
    const process = processWith({ currentStatus: "Done", overallStatus: "InProgress" });

    expect(deriveWorkbenchPanel(process)).toBe("result");
    expect(getPrimaryAction(process)).toEqual({ command: "advance", label: "继续下一阶段" });
  });

  it("guides draft states through completion and checking", () => {
    expect(getPrimaryAction(processWith({ currentStatus: "Collecting" }))).toEqual({
      command: "complete-draft",
      label: "完成草稿"
    });
    expect(getPrimaryAction(processWith({ currentStatus: "Checking" }))).toEqual({
      command: "check",
      label: "检查业务信息"
    });
  });

  it("uses review language for a pending confirmation", () => {
    expect(getPrimaryAction(processWith({ currentStatus: "WaitingUser" }))).toEqual({
      command: "confirm",
      label: "审阅并确认"
    });
  });

  it("offers recovery for errors", () => {
    expect(deriveWorkbenchPanel(processWith({ currentStatus: "Error" }))).toBe("error");
    expect(getPrimaryAction(processWith({ currentStatus: "Error" }))).toEqual({
      command: "edit",
      label: "修正并重试"
    });
  });

  it("keeps payment limited to proposal status", () => {
    const action = getPrimaryAction(
      processWith({ currentStage: "PAYMENT", currentStatus: "Done", overallStatus: "Completed" })
    );

    expect(action).toEqual({ command: "view-payment-status", label: "查看付款建议状态" });
    expect(action.label).not.toContain("执行付款");
  });
});
