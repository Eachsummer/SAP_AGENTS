import type { SapActionResult, SapBusinessTool, ToolCheckResult, ToolContext } from "@sap-agents/shared";
import { buildSapToolCall } from "./sap-tool-mapping.js";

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

function getExecutionMode(ctx: ToolContext, intent: "read" | "write") {
  if (ctx.sapSystem?.useMockTools === false && intent === "read") return "real-read-ready";
  if (ctx.sapSystem?.useMockTools === false && ctx.sapSystem.writeEnabled && intent === "write") return "real-write-ready";
  if (ctx.sapSystem?.useMockTools === false && intent === "write") return "blocked";
  return "mock";
}

function buildExecutionMetadata(ctx: ToolContext, intent: "read" | "write") {
  return {
    executionMode: getExecutionMode(ctx, intent),
    sapSystemKey: ctx.sapSystem?.systemKey ?? ctx.sapSystemId,
    sapClient: ctx.sapSystem?.client ?? ctx.sapClient,
    llmProviderKey: ctx.llmProvider?.llmProviderKey,
    modelName: ctx.llmProvider?.modelName,
    writeEnabled: ctx.sapSystem?.writeEnabled ?? ctx.writeEnabled ?? false,
    paymentExecutionEnabled: ctx.sapSystem?.paymentExecutionEnabled ?? ctx.paymentExecutionEnabled ?? false,
    mockMode: ctx.mockMode ?? ctx.sapSystem?.useMockTools ?? true
  };
}

async function toolResult(
  toolName: string,
  type: SapActionResult["businessObjectType"],
  documentNumber: string,
  ctx: ToolContext,
  input: ToolInput
): Promise<SapActionResult> {
  const sapCall = buildSapToolCall(toolName, input);
  const metadata = {
    ...buildExecutionMetadata(ctx, sapCall.intent),
    commitRequired: sapCall.commit,
    directPaymentExecutionAllowed: sapCall.allowsDirectPaymentExecution
  };

  if (metadata.executionMode === "blocked") {
    return {
      success: false,
      businessObjectType: type,
      messages: [
        {
          type: "E",
          id: "ZAGENT",
          number: "403",
          message: "SAP write execution is disabled for the active system configuration"
        }
      ],
      raw: metadata
    };
  }

  if (isRealExecutionMode(metadata.executionMode) && !isFunctionAllowed(ctx, sapCall.functionName)) {
    return {
      success: false,
      businessObjectType: type,
      messages: [
        {
          type: "E",
          id: "ZAGENT",
          number: "405",
          message: "Mapped SAP function is not allowed by the active system configuration"
        }
      ],
      raw: metadata
    };
  }

  if (isRealExecutionMode(metadata.executionMode) && ctx.sapExecutor) {
    const result = await ctx.sapExecutor.call({
      functionName: sapCall.functionName,
      payload: sapCall.payload,
      commit: sapCall.commit
    });

    return {
      ...result,
      raw: {
        ...(typeof result.raw === "object" && result.raw ? result.raw : {}),
        ...metadata
      }
    };
  }

  if (isRealExecutionMode(metadata.executionMode)) {
    return {
      success: false,
      businessObjectType: type,
      messages: [
        {
          type: "E",
          id: "ZAGENT",
          number: "503",
          message: "SAP executor is not configured for the active real SAP execution mode"
        }
      ],
      raw: metadata
    };
  }

  const message =
    type === "PAYMENT"
      ? "Payment proposal/status action simulated in DEV/Sandbox"
      : `${type} action simulated in DEV/Sandbox`;

  return {
    success: true,
    businessObjectType: type,
    documentNumber,
    documentYear: "2026",
    messages: [{ type: "S", id: "ZAGENT", number: "000", message }],
    raw: metadata
  };
}

function isRealExecutionMode(executionMode: unknown) {
  return executionMode === "real-read-ready" || executionMode === "real-write-ready";
}

function isFunctionAllowed(ctx: ToolContext, functionName: string) {
  const allowed = ctx.sapSystem?.allowedBapis;
  if (!allowed || allowed.length === 0) return false;
  return allowed.some((item) => item.toUpperCase() === functionName.toUpperCase());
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
    execute: async (input, ctx) => toolResult("create_purchase_requisition", "PR", "1000000010", ctx, input)
  },
  {
    agentKey: "procure-flow",
    name: "create_purchase_order",
    stage: "PO",
    description: "Create a purchase order from approved or auto-ready purchase input.",
    riskLevel: "medium",
    defaultExecution: "auto",
    check: async (input) => checkRequired(input, ["vendor", "material", "quantity", "plant", "deliveryDate"], false),
    execute: async (input, ctx) => toolResult("create_purchase_order", "PO", "4500001234", ctx, input)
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
    execute: async (input, ctx) => toolResult("simulate_goods_receipt", "GR", "SIM-GR-OK", ctx, input)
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
    execute: async (input, ctx) => toolResult("post_goods_receipt", "GR", "5000012345", ctx, input)
  },
  {
    agentKey: "procure-flow",
    name: "verify_invoice",
    stage: "IV",
    description: "Verify or park an incoming supplier invoice after matching checks.",
    riskLevel: "high",
    defaultExecution: "confirm",
    check: async (input) =>
      checkRequired(
        input,
        ["invoiceNumber", "purchaseOrderNumber", "amount", "currency", "quantity", "unit"],
        true,
        "Invoice verification affects AP accounting"
      ),
    execute: async (input, ctx) => toolResult("verify_invoice", "INVOICE", "5105600010", ctx, input)
  },
  {
    agentKey: "procure-flow",
    name: "create_payment_proposal",
    stage: "PAYMENT",
    description: "Create a payment proposal for human review without direct payment execution.",
    riskLevel: "high",
    defaultExecution: "confirm",
    check: async (input) => checkRequired(input, ["vendor", "amount", "currency"], true, "Payment proposal requires user confirmation"),
    execute: async (input, ctx) => toolResult("create_payment_proposal", "PAYMENT", "PAY-PROP-2026-0001", ctx, input)
  },
  {
    agentKey: "procure-flow",
    name: "query_payment_status",
    stage: "PAYMENT",
    description: "Query downstream payment status.",
    riskLevel: "low",
    defaultExecution: "auto",
    check: async (input) => {
      const hasSearchKey = Boolean(input.vendor || input.proposalId || input.paymentProposalSource);
      return {
        ready: hasSearchKey,
        missingFields: hasSearchKey ? [] : ["vendorOrProposalId"],
        warnings: [],
        requiresConfirmation: false,
        preview: input
      };
    },
    execute: async (input: ToolInput, ctx: ToolContext) => toolResult("query_payment_status", "PAYMENT", "PAY-STATUS-PAID", ctx, input)
  }
];

export function getSapBusinessTool(name: string) {
  return sapBusinessTools.find((tool) => tool.name === name);
}
