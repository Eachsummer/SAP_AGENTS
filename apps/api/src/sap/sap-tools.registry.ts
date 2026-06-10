import type { SapActionResult, SapBusinessTool, ToolCheckResult, ToolContext } from "@sap-agents/shared";

type ToolInput = Record<string, unknown>;

function checkRequired(input: ToolInput, required: string[], requiresConfirmation: boolean, reason?: string): ToolCheckResult {
  const missingFields = required.filter((field) => input[field] === undefined || input[field] === "");
  return {
    ready: missingFields.length === 0,
    missingFields,
    warnings: reason ? [reason] : [],
    requiresConfirmation,
    confirmationReason: reason,
    preview: input
  };
}

function mockResult(type: SapActionResult["businessObjectType"], documentNumber: string): SapActionResult {
  return {
    success: true,
    businessObjectType: type,
    documentNumber,
    documentYear: "2026",
    messages: [{ type: "S", id: "ZAGENT", number: "000", message: `${type} action simulated in DEV/Sandbox` }]
  };
}

export const sapBusinessTools: SapBusinessTool<ToolInput, SapActionResult>[] = [
  {
    agentKey: "procure-flow",
    name: "create_purchase_requisition",
    stage: "PR",
    description: "Create a purchase requisition from structured ProcureFlow Agent input.",
    riskLevel: "medium",
    defaultExecution: "auto",
    check: async (input) => checkRequired(input, ["material", "quantity", "plant", "deliveryDate"], false),
    execute: async () => mockResult("PR", "1000000010")
  },
  {
    agentKey: "procure-flow",
    name: "create_purchase_order",
    stage: "PO",
    description: "Create a purchase order from approved or auto-ready purchase input.",
    riskLevel: "medium",
    defaultExecution: "auto",
    check: async (input) => checkRequired(input, ["vendor", "material", "quantity", "plant"], false),
    execute: async () => mockResult("PO", "4500001234")
  },
  {
    agentKey: "procure-flow",
    name: "simulate_goods_receipt",
    stage: "GR",
    description: "Run a goods receipt simulation before inventory posting.",
    riskLevel: "medium",
    defaultExecution: "auto",
    check: async (input) =>
      checkRequired(input, ["purchaseOrderNumber", "material", "quantity", "plant", "storageLocation"], false),
    execute: async () => mockResult("GR", "SIM-GR-OK")
  },
  {
    agentKey: "procure-flow",
    name: "post_goods_receipt",
    stage: "GR",
    description: "Post goods receipt through BAPI_GOODSMVT_CREATE and commit on success.",
    riskLevel: "high",
    defaultExecution: "confirm",
    check: async (input) =>
      checkRequired(
        input,
        ["purchaseOrderNumber", "material", "quantity", "plant", "storageLocation"],
        true,
        "Goods receipt affects inventory and requires user confirmation"
      ),
    execute: async () => mockResult("GR", "5000012345")
  },
  {
    agentKey: "procure-flow",
    name: "verify_invoice",
    stage: "IV",
    description: "Verify or park an incoming supplier invoice after matching checks.",
    riskLevel: "high",
    defaultExecution: "confirm",
    check: async (input) =>
      checkRequired(input, ["invoiceNumber", "purchaseOrderNumber", "amount", "currency"], true, "Invoice verification affects AP accounting"),
    execute: async () => mockResult("INVOICE", "5105600010")
  },
  {
    agentKey: "procure-flow",
    name: "create_payment_proposal",
    stage: "PAYMENT",
    description: "Create a payment proposal for human review without direct payment execution.",
    riskLevel: "high",
    defaultExecution: "confirm",
    check: async (input) => checkRequired(input, ["vendor", "amount", "currency"], true, "Payment proposal requires user confirmation"),
    execute: async () => mockResult("PAYMENT", "PAY-PROP-2026-0001")
  },
  {
    agentKey: "procure-flow",
    name: "query_payment_status",
    stage: "PAYMENT",
    description: "Query downstream payment status.",
    riskLevel: "low",
    defaultExecution: "auto",
    check: async () => ({ ready: true, missingFields: [], warnings: [], requiresConfirmation: false, preview: {} }),
    execute: async (_input: ToolInput, _ctx: ToolContext) => mockResult("PAYMENT", "PAY-STATUS-PAID")
  }
];

export function getSapBusinessTool(name: string) {
  return sapBusinessTools.find((tool) => tool.name === name);
}
