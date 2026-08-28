import type {
  AgentOverallStatus,
  ProcureFlowProcess,
  ProcureFlowStage,
  ProcureFlowStageName,
  SapActionResult
} from "@sap-agents/shared";

type CreateProcessInput = {
  processId: string;
  domainAccount: string;
  message: string;
  currentStage?: ProcureFlowStageName;
};

type ProcureFlowEvent =
  | { type: "USER_MESSAGE"; message?: string }
  | { type: "USER_CONFIRMED"; confirmedBy: string }
  | { type: "USER_EDITED"; input: Record<string, unknown> }
  | { type: "SAP_RESULT"; success: boolean; documentNumber?: string; result?: SapActionResult };

const stageRequiredFields: Record<ProcureFlowStageName, string[]> = {
  PR: ["material", "quantity", "plant", "deliveryDate"],
  PO: ["vendor", "material", "quantity", "plant", "deliveryDate"],
  GR: ["purchaseOrderNumber", "material", "quantity", "plant", "storageLocation"],
  IV: ["invoiceNumber", "purchaseOrderNumber", "amount", "currency", "quantity", "unit"],
  PAYMENT: ["vendor", "amount", "currency"]
};

const stageTools: Record<ProcureFlowStageName, string> = {
  PR: "create_purchase_requisition",
  PO: "create_purchase_order",
  GR: "post_goods_receipt",
  IV: "verify_invoice",
  PAYMENT: "create_payment_proposal"
};

const confirmationStages = new Set<ProcureFlowStageName>(["GR", "IV", "PAYMENT"]);
const procureFlowStageOrder: ProcureFlowStageName[] = ["PR", "PO", "GR", "IV", "PAYMENT"];

export function createInitialProcess(input: CreateProcessInput): ProcureFlowProcess {
  const now = new Date().toISOString();
  const currentStage = input.currentStage ?? "PR";
  return {
    id: input.processId,
    revision: 0,
    agentKey: "procure-flow",
    agentDisplayName: "SAP ProcureFlow Agent",
    requester: { domainAccount: input.domainAccount },
    userMessage: input.message,
    currentStage,
    currentStatus: "Collecting",
    overallStatus: "Draft",
    stages: {
      [currentStage]: createStage(currentStage, extractStageInput(currentStage, input.message))
    },
    context: {},
    conversationMessages: [],
    auditLog: [`${now} process created at ${currentStage}`],
    createdAt: now,
    updatedAt: now
  };
}

export function requireCurrentStage(process: ProcureFlowProcess): ProcureFlowStage {
  const stage = process.stages[process.currentStage];
  if (!stage) {
    throw new Error(`ProcureFlow process ${process.id} has no current ${process.currentStage} stage`);
  }
  return stage;
}

export function editProcureFlowStage(
  process: ProcureFlowProcess,
  patch: Record<string, unknown>
): ProcureFlowProcess {
  const current = requireCurrentStage(process);
  if (current.status === "Running" || current.status === "Done") {
    throw new Error(`ProcureFlow ${current.stage} stage cannot be edited while ${current.status}`);
  }
  const input = { ...current.input, ...patch };
  const missingFields = getMissingFields(current.stage, input);
  return updateStage(
    process,
    {
      ...current,
      status: "Collecting",
      inputVersion: current.inputVersion + 1,
      confirmedInputVersion: undefined,
      executionKey: undefined,
      input,
      missingFields,
      selectedTool: undefined,
      validation: null,
      confirmation: null,
      sapResult: null
    },
    draftOverallStatus(process)
  );
}

export function getExpectedProcureFlowTool(stage: ProcureFlowStageName): string {
  return stageTools[stage];
}

export function procureFlowStageRequiresConfirmation(stage: ProcureFlowStageName): boolean {
  return confirmationStages.has(stage);
}

export function checkProcureFlowStage(process: ProcureFlowProcess): ProcureFlowProcess {
  const current = requireCurrentStage(process);
  if (current.status !== "Collecting" && current.status !== "Checking") return process;
  const missingFields = getMissingFields(process.currentStage, current.input);

  if (missingFields.length > 0) {
    return updateStage(
      process,
      {
        ...current,
        status: "Collecting",
        confirmedInputVersion: undefined,
        executionKey: undefined,
        missingFields,
        selectedTool: undefined,
        validation: {
          ready: false,
          missingFields,
          warnings: [],
          requiresConfirmation: false,
          preview: current.input
        },
        confirmation: null,
        sapResult: null
      },
      "NeedsInput"
    );
  }

  if (confirmationStages.has(process.currentStage)) {
    const requiredReason = confirmationReason(process.currentStage);
    return updateStage(
      process,
      {
        ...current,
        status: "WaitingUser",
        confirmedInputVersion: undefined,
        executionKey: undefined,
        missingFields: [],
        selectedTool: stageTools[process.currentStage],
        validation: {
          ready: true,
          missingFields: [],
          warnings: [requiredReason],
          requiresConfirmation: true,
          confirmationReason: requiredReason,
          preview: current.input
        },
        confirmation: {
          status: "pending",
          requiredReason,
          previewVersion: current.inputVersion,
          preview: current.input
        },
        sapResult: null
      },
      "NeedsConfirmation"
    );
  }

  return updateStage(
    process,
    {
      ...current,
      status: "Running",
      confirmedInputVersion: undefined,
      executionKey: createExecutionKey(process, current),
      missingFields: [],
      selectedTool: stageTools[process.currentStage],
      validation: {
        ready: true,
        missingFields: [],
        warnings: [],
        requiresConfirmation: false,
        preview: current.input
      },
      confirmation: null,
      sapResult: null
    },
    "InProgress"
  );
}

export function advanceProcureFlowProcess(process: ProcureFlowProcess, event: ProcureFlowEvent): ProcureFlowProcess {
  if (event.type === "USER_MESSAGE") {
    const message = event.message ?? process.userMessage ?? "";
    return editProcureFlowStage(process, extractStageInput(process.currentStage, message));
  }

  if (event.type === "USER_EDITED") {
    return editProcureFlowStage(process, event.input);
  }

  const current = requireCurrentStage(process);
  const now = new Date().toISOString();

  if (event.type === "USER_CONFIRMED") {
    if (
      current.status !== "WaitingUser" ||
      current.confirmation?.status !== "pending" ||
      current.confirmation.previewVersion !== current.inputVersion
    ) {
      return process;
    }

    return updateStage(
      process,
      {
        ...current,
        status: "Running",
        confirmedInputVersion: current.inputVersion,
        executionKey: createExecutionKey(process, current),
        confirmation: {
          ...current.confirmation,
          status: "confirmed",
          confirmedBy: event.confirmedBy,
          confirmedAt: now
        }
      },
      "InProgress"
    );
  }

  if (
    current.status !== "Running" ||
    (event.success && (current.validation?.ready !== true || current.missingFields.length > 0))
  ) {
    return process;
  }

  const sapResult: SapActionResult = event.result ?? {
    success: event.success,
    businessObjectType: mapBusinessObject(process.currentStage),
    documentNumber: event.documentNumber,
    messages: [
      {
        type: event.success ? "S" : "E",
        message: event.success ? successMessage(process.currentStage) : "SAP 业务处理失败"
      }
    ]
  };
  const status = event.success ? "Done" : "Error";
  const overallStatus: AgentOverallStatus = event.success
    ? process.currentStage === "PAYMENT"
      ? "Completed"
      : "InProgress"
    : "Error";

  return updateStage(process, { ...current, status, sapResult }, overallStatus);
}

export function createNextProcureFlowStage(process: ProcureFlowProcess): ProcureFlowProcess {
  if (process.currentStatus !== "Done") return process;

  const nextStage = getNextStage(process.currentStage);
  if (!nextStage) return process;

  const now = new Date().toISOString();
  const input = deriveNextStageInput(process, nextStage);
  return {
    ...withoutPendingConfirmation(process),
    currentStage: nextStage,
    currentStatus: "Collecting",
    overallStatus: "InProgress",
    stages: {
      ...process.stages,
      [nextStage]: createStage(nextStage, input)
    },
    auditLog: [...process.auditLog, `${now} advanced to ${nextStage}`],
    updatedAt: now
  };
}

function createStage(stage: ProcureFlowStageName, input: Record<string, unknown>): ProcureFlowStage {
  return {
    stage,
    status: "Collecting",
    inputVersion: 0,
    input,
    missingFields: [],
    validation: null,
    confirmation: null,
    sapResult: null
  };
}

function updateStage(
  process: ProcureFlowProcess,
  stage: ProcureFlowStage,
  overallStatus: AgentOverallStatus
): ProcureFlowProcess {
  const now = new Date().toISOString();
  const base = withoutPendingConfirmation(process);
  const pendingConfirmation = stage.confirmation?.status === "pending" ? stage.confirmation : undefined;
  return {
    ...base,
    currentStage: stage.stage,
    currentStatus: stage.status,
    overallStatus,
    stages: {
      ...process.stages,
      [stage.stage]: stage
    },
    ...(pendingConfirmation ? { pendingConfirmation } : {}),
    auditLog: [...process.auditLog, `${now} ${stage.stage}.${stage.status}`],
    updatedAt: now
  };
}

function withoutPendingConfirmation(process: ProcureFlowProcess): Omit<ProcureFlowProcess, "pendingConfirmation"> {
  const { pendingConfirmation: _pendingConfirmation, ...rest } = process;
  return rest;
}

function draftOverallStatus(process: ProcureFlowProcess): AgentOverallStatus {
  return Object.values(process.stages).some((stage) => stage?.status === "Done") ? "InProgress" : "Draft";
}

function createExecutionKey(process: ProcureFlowProcess, stage: ProcureFlowStage): string {
  return `${process.id}:${stage.stage}:${stage.inputVersion}`;
}

function getNextStage(stage: ProcureFlowStageName): ProcureFlowStageName | undefined {
  const index = procureFlowStageOrder.indexOf(stage);
  if (index < 0) return undefined;
  return procureFlowStageOrder[index + 1];
}

function deriveNextStageInput(process: ProcureFlowProcess, nextStage: ProcureFlowStageName): Record<string, unknown> {
  const previousStage = process.stages[process.currentStage];
  const previousInput = previousStage?.input ?? {};
  const context = process.context;
  const prNumber = getDocumentNumber(process.stages.PR?.sapResult) ?? "1000000010";
  const poNumber = getDocumentNumber(process.stages.PO?.sapResult) ?? "4500001234";

  if (nextStage === "PO") {
    return {
      purchaseRequisitionNumber: prNumber,
      vendor: previousInput.vendor ?? context.vendor ?? "V1000",
      material: previousInput.material ?? context.material ?? "HT-1000",
      quantity: previousInput.quantity ?? context.quantity ?? 5,
      plant: previousInput.plant ?? context.plant ?? "1000",
      deliveryDate: previousInput.deliveryDate ?? context.deliveryDate
    };
  }

  if (nextStage === "GR") {
    return {
      purchaseOrderNumber: poNumber,
      material: process.stages.PO?.input.material ?? previousInput.material ?? "HT-1000",
      quantity: process.stages.PO?.input.quantity ?? previousInput.quantity ?? 5,
      unit: process.stages.PO?.input.unit ?? previousInput.unit ?? "EA",
      plant: process.stages.PO?.input.plant ?? previousInput.plant ?? "1000",
      storageLocation: previousInput.storageLocation ?? "0001"
    };
  }

  if (nextStage === "IV") {
    return {
      invoiceNumber: previousInput.invoiceNumber ?? "INV-2026-0001",
      purchaseOrderNumber: poNumber,
      purchaseOrderItem: previousInput.purchaseOrderItem ?? "00010",
      amount: previousInput.amount ?? 6000,
      currency: previousInput.currency ?? "CNY",
      quantity: previousInput.quantity ?? process.stages.PO?.input.quantity ?? 5,
      unit: previousInput.unit ?? process.stages.PO?.input.unit ?? "EA"
    };
  }

  return {
    paymentProposalSource: getDocumentNumber(process.stages.IV?.sapResult) ?? "5105600010",
    vendor: process.stages.PO?.input.vendor ?? previousInput.vendor ?? "V1000",
    amount: process.stages.IV?.input.amount ?? previousInput.amount ?? 6000,
    currency: process.stages.IV?.input.currency ?? previousInput.currency ?? "CNY"
  };
}

function getDocumentNumber(result?: SapActionResult | null) {
  return result?.documentNumber;
}

function getMissingFields(stage: ProcureFlowStageName, input: Record<string, unknown>): string[] {
  return stageRequiredFields[stage].filter((field) => input[field] === undefined || input[field] === "");
}

function extractStageInput(stage: ProcureFlowStageName, message: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  const quantity = message.match(/数量\s*(\d+(?:\.\d+)?)/)?.[1] ?? message.match(/收[了货]?\s*(\d+(?:\.\d+)?)/)?.[1];
  const plant = message.match(/工厂\s*([A-Z0-9]{4})/i)?.[1];
  const storageLocation = message.match(/库位\s*([A-Z0-9]{4})/i)?.[1];
  const purchaseOrderNumber = message.match(/(?:PO|采购订单)\s*([0-9]{8,12})/i)?.[1];
  const material = message.match(/物料\s*([A-Z0-9_-]+)/i)?.[1];
  const deliveryDate = message.match(/交期\s*(\d{4}-\d{2}-\d{2})/)?.[1];
  const vendor = message.match(/供应商\s*([A-Z0-9_-]+)/i)?.[1];
  const amount = message.match(/金额\s*(\d+(?:\.\d+)?)/)?.[1];
  const currency = message.match(/\b(CNY|RMB|USD|EUR)\b/i)?.[1];
  const invoiceNumber = message.match(/发票\s*([A-Z0-9_-]+)/i)?.[1];

  if (material) input.material = material;
  if (quantity) input.quantity = Number(quantity);
  if (plant) input.plant = plant;
  if (storageLocation) input.storageLocation = storageLocation;
  if (purchaseOrderNumber) input.purchaseOrderNumber = purchaseOrderNumber;
  if (deliveryDate) input.deliveryDate = deliveryDate;
  if (vendor) input.vendor = vendor;
  if (amount) input.amount = Number(amount);
  if (currency) input.currency = currency.toUpperCase();
  if (invoiceNumber) input.invoiceNumber = invoiceNumber;

  if (stage === "PAYMENT" && !input.currency) input.currency = "CNY";
  return input;
}

function confirmationReason(stage: ProcureFlowStageName): string {
  if (stage === "GR") return "收货会影响库存，需由用户确认业务影响后执行";
  if (stage === "IV") return "发票校验会影响应付账务，需由用户确认后执行";
  return "付款建议及状态处理需由财务用户确认，不会直接执行付款";
}

function successMessage(stage: ProcureFlowStageName) {
  if (stage === "PR") return "采购申请已在模拟 SAP 中创建";
  if (stage === "PO") return "采购订单已在模拟 SAP 中创建";
  if (stage === "GR") return "收货物料凭证已在模拟 SAP 中创建";
  if (stage === "IV") return "发票校验已在模拟 SAP 中完成";
  return "付款建议及状态已在模拟 SAP 中生成，未执行直接付款";
}

function mapBusinessObject(stage: ProcureFlowStageName) {
  if (stage === "IV") return "INVOICE";
  if (stage === "PAYMENT") return "PAYMENT";
  return stage;
}
