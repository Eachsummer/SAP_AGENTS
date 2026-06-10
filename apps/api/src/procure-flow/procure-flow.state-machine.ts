import type { ProcureFlowProcess, ProcureFlowStage, ProcureFlowStageName, SapActionResult } from "@sap-agents/shared";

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
  | { type: "SAP_RESULT"; success: boolean; documentNumber?: string };

const stageRequiredFields: Record<ProcureFlowStageName, string[]> = {
  PR: ["material", "quantity", "plant", "deliveryDate"],
  PO: ["vendor", "material", "quantity", "plant"],
  GR: ["purchaseOrderNumber", "material", "quantity", "plant", "storageLocation"],
  IV: ["invoiceNumber", "purchaseOrderNumber", "amount", "currency"],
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
    agentKey: "procure-flow",
    agentDisplayName: "SAP ProcureFlow Agent",
    requester: { domainAccount: input.domainAccount },
    userMessage: input.message,
    currentStage,
    currentStatus: "Collecting",
    stages: {
      [currentStage]: createStage(currentStage, "Collecting", extractStageInput(currentStage, input.message))
    },
    context: {},
    auditLog: [`${now} process created at ${currentStage}`],
    createdAt: now,
    updatedAt: now
  };
}

export function advanceProcureFlowProcess(process: ProcureFlowProcess, event: ProcureFlowEvent): ProcureFlowProcess {
  const currentStage = process.currentStage;
  const current = process.stages[currentStage] ?? createStage(currentStage, "Collecting", {});
  const message = event.type === "USER_MESSAGE" ? event.message ?? process.userMessage ?? "" : process.userMessage ?? "";
  const mergedInput =
    event.type === "USER_EDITED"
      ? { ...current.input, ...event.input }
      : { ...current.input, ...extractStageInput(currentStage, message) };
  const missingFields = getMissingFields(currentStage, mergedInput);
  const now = new Date().toISOString();

  if (event.type === "USER_CONFIRMED") {
    if (current.status !== "WaitingUser" || current.confirmation?.status !== "pending") {
      return process;
    }

    return updateStage(process, {
      ...current,
      status: "Running",
      confirmation: current.confirmation
        ? { ...current.confirmation, status: "confirmed", confirmedBy: event.confirmedBy, confirmedAt: now }
        : null
    });
  }

  if (event.type === "SAP_RESULT") {
    return updateStage(process, {
      ...current,
      status: event.success ? "Done" : "Error",
      sapResult: {
        success: event.success,
        businessObjectType: mapBusinessObject(currentStage),
        documentNumber: event.documentNumber,
        messages: [
          {
            type: event.success ? "S" : "E",
            message: event.success ? successMessage(currentStage) : "SAP business error"
          }
        ]
      }
    });
  }

  if (missingFields.length > 0) {
    return updateStage(process, {
      ...current,
      status: "Collecting",
      input: mergedInput,
      missingFields,
      validation: {
        ready: false,
        missingFields,
        warnings: [],
        requiresConfirmation: false,
        preview: mergedInput
      }
    });
  }

  if (confirmationStages.has(currentStage)) {
    const requiredReason = confirmationReason(currentStage);
    return updateStage(process, {
      ...current,
      status: "WaitingUser",
      input: mergedInput,
      missingFields: [],
      selectedTool: stageTools[currentStage],
      validation: {
        ready: true,
        missingFields: [],
        warnings: [requiredReason],
        requiresConfirmation: true,
        confirmationReason: requiredReason,
        preview: mergedInput
      },
      confirmation: {
        status: "pending",
        requiredReason,
        preview: mergedInput
      }
    });
  }

  return updateStage(process, {
    ...current,
    status: "Running",
    input: mergedInput,
    missingFields: [],
    selectedTool: stageTools[currentStage],
    validation: {
      ready: true,
      missingFields: [],
      warnings: [],
      requiresConfirmation: false,
      preview: mergedInput
    }
  });
}

export function createNextProcureFlowStage(process: ProcureFlowProcess): ProcureFlowProcess {
  if (process.currentStatus !== "Done") return process;

  const nextStage = getNextStage(process.currentStage);
  if (!nextStage) return process;

  const now = new Date().toISOString();
  const input = deriveNextStageInput(process, nextStage);
  const next = {
    ...process,
    currentStage: nextStage,
    currentStatus: "Collecting" as const,
    stages: {
      ...process.stages,
      [nextStage]: createStage(nextStage, "Collecting", input)
    },
    auditLog: [...process.auditLog, `${now} advanced to ${nextStage}`],
    updatedAt: now
  };

  return advanceProcureFlowProcess(next, { type: "USER_EDITED", input });
}

function createStage(stage: ProcureFlowStageName, status: ProcureFlowStage["status"], input: Record<string, unknown>): ProcureFlowStage {
  return {
    stage,
    status,
    input,
    missingFields: [],
    validation: null,
    confirmation: null,
    sapResult: null
  };
}

function updateStage(process: ProcureFlowProcess, stage: ProcureFlowStage): ProcureFlowProcess {
  const now = new Date().toISOString();
  return {
    ...process,
    currentStage: stage.stage,
    currentStatus: stage.status,
    stages: {
      ...process.stages,
      [stage.stage]: stage
    },
    auditLog: [...process.auditLog, `${now} ${stage.stage}.${stage.status}`],
    updatedAt: now
  };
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
      plant: previousInput.plant ?? context.plant ?? "1000"
    };
  }

  if (nextStage === "GR") {
    return {
      purchaseOrderNumber: poNumber,
      material: process.stages.PO?.input.material ?? previousInput.material ?? "HT-1000",
      quantity: process.stages.PO?.input.quantity ?? previousInput.quantity ?? 5,
      plant: process.stages.PO?.input.plant ?? previousInput.plant ?? "1000",
      storageLocation: previousInput.storageLocation ?? "0001"
    };
  }

  if (nextStage === "IV") {
    return {
      invoiceNumber: previousInput.invoiceNumber ?? "INV-2026-0001",
      purchaseOrderNumber: poNumber,
      amount: previousInput.amount ?? 6000,
      currency: previousInput.currency ?? "CNY"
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
  if (stage === "GR") return "GR affects inventory and needs user responsibility confirmation";
  if (stage === "IV") return "Invoice verification affects AP accounting and needs user confirmation";
  return "Payment proposal needs user confirmation before downstream payment processing";
}

function successMessage(stage: ProcureFlowStageName) {
  if (stage === "PR") return "Purchase requisition created in mock SAP";
  if (stage === "PO") return "Purchase order created in mock SAP";
  if (stage === "GR") return "Goods receipt material document created in mock SAP";
  if (stage === "IV") return "Invoice verification completed in mock SAP";
  return "Payment proposal/status generated in mock SAP";
}

function mapBusinessObject(stage: ProcureFlowStageName) {
  if (stage === "IV") return "INVOICE";
  if (stage === "PAYMENT") return "PAYMENT";
  return stage;
}
