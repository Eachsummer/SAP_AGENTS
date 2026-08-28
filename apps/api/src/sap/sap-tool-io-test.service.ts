import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import type { AgentKey, SapActionResult, ToolContext } from "@sap-agents/shared";
import { PlatformConfigService } from "../platform/config/platform-config.service.js";
import { createBusinessToolRegistry } from "../platform/tools/business-tool-registry.js";
import { getSapToolMapping } from "./sap-tool-mapping.js";
import { sapBusinessTools } from "./sap-tools.registry.js";

type SapToolIoTestInput = {
  agentKey: AgentKey;
  toolName: string;
  input?: Record<string, unknown>;
  actor?: string;
};

type SapToolIoTestOption = {
  agentKey: AgentKey;
  toolName: string;
  label: string;
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  intent: "read" | "write";
  commitRequired: boolean;
  requiresHumanConfirmation: boolean;
  sampleInput: Record<string, unknown>;
};

const registry = createBusinessToolRegistry(sapBusinessTools);
const sampleDeliveryDate = getFutureDate(30);

const toolSamples: Record<string, { label: string; sampleInput: Record<string, unknown> }> = {
  create_purchase_requisition: {
    label: "创建采购申请",
    sampleInput: {
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      deliveryDate: sampleDeliveryDate
    }
  },
  create_purchase_order: {
    label: "创建采购订单",
    sampleInput: {
      vendor: "100012",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      deliveryDate: sampleDeliveryDate
    }
  },
  simulate_goods_receipt: {
    label: "模拟收货校验",
    sampleInput: {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    }
  },
  post_goods_receipt: {
    label: "收货过账",
    sampleInput: {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    }
  },
  verify_invoice: {
    label: "发票校验",
    sampleInput: {
      invoiceNumber: "INV-DEV-0001",
      purchaseOrderNumber: "4500001234",
      purchaseOrderItem: "00010",
      amount: 7140,
      currency: "EUR",
      quantity: 5,
      unit: "EA"
    }
  },
  create_payment_proposal: {
    label: "生成付款建议",
    sampleInput: {
      vendor: "100012",
      amount: 7140,
      currency: "EUR"
    }
  },
  query_payment_status: {
    label: "查询付款状态",
    sampleInput: {
      vendor: "100012",
      proposalId: "PAY-PROP-2026-0001"
    }
  }
};

export function listSapToolIoTestOptions(): SapToolIoTestOption[] {
  return registry.list("procure-flow").map((tool) => {
    const mapping = getSapToolMapping(tool.name);
    const sample = toolSamples[tool.name];
    return {
      agentKey: tool.agentKey,
      toolName: tool.name,
      label: sample?.label ?? tool.name,
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      intent: mapping.intent,
      commitRequired: mapping.commit,
      requiresHumanConfirmation: tool.defaultExecution === "confirm" || tool.riskLevel === "high",
      sampleInput: sample?.sampleInput ?? {}
    };
  });
}

@Injectable()
export class SapToolIoTestService {
  constructor(@Inject(PlatformConfigService) private readonly platformConfig: PlatformConfigService) {}

  listOptions(): SapToolIoTestOption[] {
    return listSapToolIoTestOptions();
  }

  async run(request: SapToolIoTestInput) {
    const tool = registry.get(request.agentKey, request.toolName);
    if (!tool) {
      throw new BadRequestException(`Unknown Business Tool: ${request.agentKey}/${request.toolName}`);
    }

    const mapping = getSapToolMapping(tool.name);
    const summary = this.platformConfig.getSummary();
    const sapSystem = {
      ...summary.sapSystem,
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false
    };
    const actor = request.actor || "corp\\tool.tester";
    const input = request.input ?? {};
    const ctx: ToolContext = {
      processId: createIoTestId(),
      domainAccount: actor,
      sapSystemId: sapSystem.systemKey,
      sapClient: sapSystem.client,
      sapSystem,
      llmProvider: summary.llmProvider,
      mockMode: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      dryRun: true
    };

    const startedAt = Date.now();
    const check = await tool.check(input, ctx);
    const result = check.ready ? await tool.execute(input, ctx) : null;

    return {
      agentKey: request.agentKey,
      toolName: tool.name,
      label: toolSamples[tool.name]?.label ?? tool.name,
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      inputSummary: summarizeInput(input),
      check,
      executed: Boolean(result),
      result: result ? sanitizeSapActionResult(result) : null,
      execution: {
        mode: "mock-io-test",
        sapSystemKey: sapSystem.systemKey,
        sapClient: sapSystem.client,
        sapIntent: mapping.intent,
        commitRequired: mapping.commit,
        requiresHumanConfirmation: tool.defaultExecution === "confirm" || tool.riskLevel === "high",
        realSapCalled: false
      },
      durationMs: Math.max(0, Date.now() - startedAt),
      createdAt: new Date().toISOString()
    };
  }
}

function sanitizeSapActionResult(result: SapActionResult) {
  const raw = toRecord(result.raw);
  return {
    success: result.success,
    businessObjectType: result.businessObjectType,
    documentNumber: result.documentNumber,
    documentYear: result.documentYear,
    messages: result.messages,
    raw: {
      executionMode: raw.executionMode,
      sapSystemKey: raw.sapSystemKey,
      sapClient: raw.sapClient,
      writeEnabled: raw.writeEnabled,
      paymentExecutionEnabled: raw.paymentExecutionEnabled,
      mockMode: raw.mockMode,
      commitRequired: raw.commitRequired,
      directPaymentExecutionAllowed: raw.directPaymentExecutionAllowed
    }
  };
}

function summarizeInput(input: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  let redactedFieldCount = 0;
  for (const [key, value] of Object.entries(input)) {
    if (isSensitiveKey(key) || isUnsafeValue(value)) {
      redactedFieldCount += 1;
      continue;
    }
    fields[key] = value;
  }
  return { fields, redactedFieldCount };
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function isSensitiveKey(key: string) {
  return /(password|api.?key|token|authorization|secret|credential|certificate|private.?key)/i.test(key);
}

function isUnsafeValue(value: unknown) {
  if (typeof value !== "string") return false;
  return /BAPI_|RFC_|\/sap\/bc\/soap\/rfc|Bearer\s+/i.test(value);
}

function createIoTestId() {
  return `IO-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function getFutureDate(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
