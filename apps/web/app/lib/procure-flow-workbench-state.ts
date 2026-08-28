import type { ProcureFlowProcess } from "@sap-agents/shared";

export type WorkbenchPanel = "empty" | "draft" | "confirm" | "running" | "result" | "error";

export type WorkbenchCommand =
  | "start"
  | "complete-draft"
  | "check"
  | "confirm"
  | "wait"
  | "advance"
  | "edit"
  | "view-result"
  | "view-payment-status";

export type WorkbenchPrimaryAction = {
  command: WorkbenchCommand;
  label: string;
};

export function deriveWorkbenchPanel(process: ProcureFlowProcess | null): WorkbenchPanel {
  if (!process) return "empty";

  switch (process.currentStatus) {
    case "WaitingUser":
      return "confirm";
    case "Running":
      return "running";
    case "Done":
      return "result";
    case "Error":
      return "error";
    default:
      return "draft";
  }
}

export function getPrimaryAction(process: ProcureFlowProcess | null): WorkbenchPrimaryAction {
  if (!process) return { command: "start", label: "发起采购流程" };

  if (process.currentStage === "PAYMENT" && process.currentStatus === "Done") {
    return { command: "view-payment-status", label: "查看付款建议状态" };
  }

  switch (process.currentStatus) {
    case "Collecting":
      return { command: "complete-draft", label: "完成草稿" };
    case "Checking":
      return { command: "check", label: "检查业务信息" };
    case "WaitingUser":
      return { command: "confirm", label: "审阅并确认" };
    case "Running":
      return { command: "wait", label: "正在执行" };
    case "Done":
      return process.overallStatus === "Completed"
        ? { command: "view-result", label: "查看执行结果" }
        : { command: "advance", label: "继续下一阶段" };
    case "Error":
      return { command: "edit", label: "修正并重试" };
  }
}
