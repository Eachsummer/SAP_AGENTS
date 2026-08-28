import type { ProcureFlowProcess, ProcureFlowStageName } from "@sap-agents/shared";

export const procureFlowStages: ProcureFlowStageName[] = ["PR", "PO", "GR", "IV", "PAYMENT"];

export type DraftFieldKind = "text" | "number" | "date" | "money";

export type StageDraftField = {
  key: string;
  label: string;
  kind: DraftFieldKind;
  unit?: string;
  helper: string;
};

export type AiInsight = {
  completed: string[];
  waitingForUser: string[];
  nextAction: string;
};

export const stageMeta: Record<ProcureFlowStageName, { label: string; description: string }> = {
  PR: { label: "采购申请", description: "理解采购需求并生成可修改的申请草稿" },
  PO: { label: "采购订单", description: "核对供应商、价格和交期后生成订单" },
  GR: { label: "收货", description: "核对实收数量和库存影响后确认收货" },
  IV: { label: "发票校验", description: "核对订单、收货和发票之间的差异" },
  PAYMENT: { label: "付款建议", description: "只生成建议和跟踪状态" }
};

export const agentCatalog = [
  {
    agentKey: "procure-flow",
    name: "采购到付款助手",
    title: "采购到付款",
    status: "当前示例",
    risk: "中高",
    description: "覆盖采购申请、采购订单、收货、发票校验和付款建议，是平台首个可用应用。"
  },
  {
    agentKey: "inventory",
    name: "库存协同助手",
    title: "库存协同",
    status: "后续扩展",
    risk: "中",
    description: "计划支持库存查询、补货建议和异常库存解释。"
  },
  {
    agentKey: "sales-order",
    name: "销售订单助手",
    title: "销售订单",
    status: "后续扩展",
    risk: "中",
    description: "计划支持订单状态查询、交期解释和销售流程协同。"
  },
  {
    agentKey: "finance",
    name: "财务协同助手",
    title: "财务协同",
    status: "后续扩展",
    risk: "高",
    description: "计划支持凭证查询、差异解释和财务流程辅助。"
  },
  {
    agentKey: "master-data",
    name: "主数据助手",
    title: "主数据维护",
    status: "后续扩展",
    risk: "中",
    description: "计划支持物料、供应商和业务主数据的检查与维护协同。"
  }
];

export const seedProcess: ProcureFlowProcess = {
  id: "PF-20260604",
  revision: 0,
  agentKey: "procure-flow",
  agentDisplayName: "SAP ProcureFlow Agent",
  requester: { domainAccount: "corp\\demo.user", sapUser: "SAP_AGENT_DEMO" },
  userMessage: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15",
  currentStage: "GR",
  currentStatus: "WaitingUser",
  overallStatus: "NeedsConfirmation",
  stages: {
    PR: {
      stage: "PR",
      status: "Done",
      inputVersion: 0,
      input: { material: "HT-1000", quantity: 5, plant: "1000", deliveryDate: "2026-06-15" },
      missingFields: [],
      selectedTool: "create_purchase_requisition",
      validation: null,
      confirmation: null,
      sapResult: {
        success: true,
        businessObjectType: "PR",
        documentNumber: "1000000010",
        documentYear: "2026",
        messages: [{ type: "S", id: "ZAGENT", number: "000", message: "Purchase requisition created in mock SAP" }]
      }
    },
    PO: {
      stage: "PO",
      status: "Done",
      inputVersion: 0,
      input: { vendor: "V1000", material: "HT-1000", quantity: 5, plant: "1000", purchaseRequisitionNumber: "1000000010" },
      missingFields: [],
      selectedTool: "create_purchase_order",
      validation: null,
      confirmation: null,
      sapResult: {
        success: true,
        businessObjectType: "PO",
        documentNumber: "4500001234",
        documentYear: "2026",
        messages: [{ type: "S", id: "ZAGENT", number: "000", message: "Purchase order created in mock SAP" }]
      }
    },
    GR: {
      stage: "GR",
      status: "WaitingUser",
      inputVersion: 0,
      input: { purchaseOrderNumber: "4500001234", material: "HT-1000", quantity: 5, plant: "1000", storageLocation: "0001" },
      missingFields: [],
      selectedTool: "post_goods_receipt",
      validation: {
        ready: true,
        missingFields: [],
        warnings: ["GR affects inventory and needs user responsibility confirmation"],
        requiresConfirmation: true,
        confirmationReason: "GR affects inventory and needs user responsibility confirmation",
        preview: { movementType: "101", purchaseOrderNumber: "4500001234", quantity: 5 }
      },
      confirmation: {
        status: "pending",
        requiredReason: "GR affects inventory and needs user responsibility confirmation",
        previewVersion: 0,
        preview: { movementType: "101", purchaseOrderNumber: "4500001234", quantity: 5 }
      },
      sapResult: null
    }
  },
  context: {
    mockMode: true,
    sapSystem: {
      systemKey: "s4-dev-300",
      displayName: "S/4HANA DEV 300",
      environment: "development",
      client: "300",
      baseUrl: "https://sap-dev-300.example.internal",
      soapRfcPath: "/sap/bc/soap/rfc",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false,
      accountLabel: "SAP_DEV_AGENT",
      credentialRef: "mock-secret:sap-s4-dev-300",
      allowedBapis: ["BAPI_PR_CREATE", "BAPI_PO_CREATE1", "BAPI_GOODSMVT_CREATE", "BAPI_TRANSACTION_COMMIT"],
      active: true,
      lastHealthCheckStatus: "healthy"
    },
    llmProvider: {
      llmProviderKey: "openai-compatible-default",
      displayName: "OpenAI-compatible Provider",
      environment: "local",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      modelName: "openai-compatible-model",
      modelOptions: ["openai-compatible-model", "gpt-4.1", "gpt-4o"],
      apiKeyRef: "mock-secret:openai-compatible-default",
      allowedUseCases: ["intent_understanding", "field_extraction", "sap_return_explanation"],
      active: true,
      lastHealthCheckStatus: "healthy"
    }
  },
  conversationMessages: [],
  auditLog: ["2026-06-04 PR.Done", "2026-06-04 PO.Done", "2026-06-04 GR.WaitingUser"],
  createdAt: "2026-06-04T09:00:00.000Z",
  updatedAt: "2026-06-04T09:10:00.000Z"
};

export const defaultMessage = "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15";

export function getDocumentNumber(process: ProcureFlowProcess, stage: ProcureFlowStageName) {
  return process.stages[stage]?.sapResult?.documentNumber;
}

export function getCurrentTool(process: ProcureFlowProcess) {
  return process.stages[process.currentStage]?.selectedTool ?? "等待字段补全";
}

export function getProcessCompletion(process: ProcureFlowProcess) {
  const done = procureFlowStages.filter((stage) => process.stages[stage]?.status === "Done").length;
  return Math.round((done / procureFlowStages.length) * 100);
}

export function getBusinessErrorSummary(process: ProcureFlowProcess) {
  const messages = process.stages[process.currentStage]?.sapResult?.messages.map((message) => message.message).join(" ") ?? "";
  if (/permission|authorization|not authorized|权限/i.test(messages)) {
    return "当前账号缺少完成该业务动作所需的权限，请联系流程负责人处理。";
  }
  if (/timeout|network|connection|连接|超时/i.test(messages)) {
    return "业务系统暂时未返回结果。当前草稿已保留，请稍后重新检查。";
  }
  if (/master data|vendor|material|主数据|供应商|物料/i.test(messages)) {
    return "相关主数据未通过业务检查，请核对物料、供应商或组织信息。";
  }
  return "当前业务动作未完成。请根据页面提示修正草稿后重新检查；技术详情仅管理员可查看。";
}

export function getStageDraftFields(stage: ProcureFlowStageName): StageDraftField[] {
  return draftFieldsByStage[stage];
}

export function applyStageDraftAdjustment(
  process: ProcureFlowProcess,
  stage: ProcureFlowStageName,
  fields: Record<string, unknown>,
  updatedBy = "corp\\demo.user"
): ProcureFlowProcess {
  const current = process.stages[stage];
  if (!current) return process;
  const nextInput = { ...current.input, ...fields };
  const now = new Date().toISOString();
  const existingAdjustments = Array.isArray(process.context.stageAdjustments)
    ? (process.context.stageAdjustments as Array<Record<string, unknown>>)
    : [];

  return {
    ...process,
    stages: {
      ...process.stages,
      [stage]: {
        ...current,
        input: nextInput
      }
    },
    context: {
      ...process.context,
      stageAdjustments: [
        ...existingAdjustments,
        {
          stage,
          fields,
          updatedBy,
          updatedAt: now
        }
      ]
    },
    auditLog: [...process.auditLog, `${now} ${stage}.DraftAdjusted`],
    updatedAt: now
  };
}

export function createStageDraftDisplay(
  process: ProcureFlowProcess,
  stage: ProcureFlowStageName,
  fields: Record<string, unknown>
) {
  return {
    ...(process.stages[stage]?.input ?? {}),
    ...fields
  };
}

export function getAiInsight(process: ProcureFlowProcess): AiInsight {
  const stage = process.stages[process.currentStage];
  const completed = ["已理解采购到付款业务需求"];
  const waitingForUser: string[] = [];
  const fieldLabels = new Map(getStageDraftFields(process.currentStage).map((field) => [field.key, field.label]));

  if (stage?.input && Object.keys(stage.input).length > 0) {
    completed.push("已整理关键业务信息");
  }
  if (stage?.selectedTool) {
    completed.push("已准备下一步业务处理");
  }
  if (stage?.validation?.ready) {
    completed.push("已完成主数据与风险检查");
  }
  if (stage?.sapResult?.success) {
    completed.push("已记录业务结果并生成说明");
  }

  if (stage?.missingFields && stage.missingFields.length > 0) {
    waitingForUser.push(`请补充：${stage.missingFields.map((field) => fieldLabels.get(field) ?? "必要业务信息").join("、")}`);
  }
  if (process.currentStatus === "WaitingUser") {
    waitingForUser.push(waitingMessageByStage[process.currentStage]);
  }
  if (process.currentStatus === "Collecting" && waitingForUser.length === 0) {
    waitingForUser.push("请确认或补充当前草稿字段");
  }

  return {
    completed,
    waitingForUser,
    nextAction: nextActionByStatus(process)
  };
}

export function findLatestResult(process: ProcureFlowProcess) {
  return [...procureFlowStages].reverse().find((stage) => process.stages[stage]?.sapResult) ?? process.currentStage;
}

export function completeCurrentStageForDemo(process: ProcureFlowProcess): ProcureFlowProcess {
  const stage = process.currentStage;
  const documentByStage: Record<ProcureFlowStageName, string> = {
    PR: "1000000010",
    PO: "4500001234",
    GR: "5000012345",
    IV: "5105600010",
    PAYMENT: "PAY-PROP-2026-0001"
  };
  const businessObjectByStage: Record<ProcureFlowStageName, "PR" | "PO" | "GR" | "INVOICE" | "PAYMENT"> = {
    PR: "PR",
    PO: "PO",
    GR: "GR",
    IV: "INVOICE",
    PAYMENT: "PAYMENT"
  };
  const messageByStage: Record<ProcureFlowStageName, string> = {
    PR: "Purchase requisition created in mock SAP",
    PO: "Purchase order created in mock SAP",
    GR: "Goods receipt material document created in mock SAP",
    IV: "Invoice verification completed in mock SAP",
    PAYMENT: "Payment proposal/status generated in mock SAP"
  };

  return {
    ...process,
    currentStatus: "Done",
    stages: {
      ...process.stages,
      [stage]: {
        ...process.stages[stage]!,
        status: "Done",
        confirmation: process.stages[stage]?.confirmation
          ? { ...process.stages[stage]!.confirmation!, status: "confirmed", confirmedBy: "corp\\demo.user", confirmedAt: new Date().toISOString() }
          : null,
        sapResult: {
          success: true,
          businessObjectType: businessObjectByStage[stage],
          documentNumber: documentByStage[stage],
          documentYear: "2026",
          messages: [{ type: "S", id: "ZAGENT", number: "000", message: messageByStage[stage] }]
        }
      }
    },
    auditLog: [...process.auditLog, `${new Date().toISOString()} ${stage}.Done`],
    updatedAt: new Date().toISOString()
  };
}

export function advanceDemoProcessToNextStage(process: ProcureFlowProcess): ProcureFlowProcess {
  if (process.currentStatus !== "Done") return process;

  const nextStage = getNextStage(process.currentStage);
  if (!nextStage) return process;

  const now = new Date().toISOString();
  const nextStageInput = deriveDemoStageInput(process, nextStage);
  const waitingForUser = nextStage === "GR" || nextStage === "IV" || nextStage === "PAYMENT";
  const nextProcess: ProcureFlowProcess = {
    ...process,
    currentStage: nextStage,
    currentStatus: waitingForUser ? "WaitingUser" : "Done",
    stages: {
      ...process.stages,
      [nextStage]: {
        stage: nextStage,
        status: waitingForUser ? "WaitingUser" : "Done",
        input: nextStageInput,
        missingFields: [],
        selectedTool: toolByStage[nextStage],
        validation: {
          ready: true,
          missingFields: [],
          warnings: waitingForUser ? [confirmationReasonByStage[nextStage]] : [],
          requiresConfirmation: waitingForUser,
          confirmationReason: waitingForUser ? confirmationReasonByStage[nextStage] : undefined,
          preview: nextStageInput
        },
        confirmation: waitingForUser
          ? {
              status: "pending",
              requiredReason: confirmationReasonByStage[nextStage],
              preview: nextStageInput
            }
          : null,
        sapResult: null
      }
    },
    auditLog: [...process.auditLog, `${now} advanced to ${nextStage}`],
    updatedAt: now
  };

  return waitingForUser ? nextProcess : completeCurrentStageForDemo(nextProcess);
}

const toolByStage: Record<ProcureFlowStageName, string> = {
  PR: "create_purchase_requisition",
  PO: "create_purchase_order",
  GR: "post_goods_receipt",
  IV: "verify_invoice",
  PAYMENT: "create_payment_proposal"
};

const draftFieldsByStage: Record<ProcureFlowStageName, StageDraftField[]> = {
  PR: [
    { key: "material", label: "物料", kind: "text", helper: "如 HT-1000" },
    { key: "quantity", label: "数量", kind: "number", unit: "EA", helper: "调整采购申请数量" },
    { key: "deliveryDate", label: "交期", kind: "date", helper: "期望交货日期" },
    { key: "plant", label: "工厂", kind: "text", helper: "SAP 工厂代码" },
    { key: "purchaseOrg", label: "采购组织", kind: "text", helper: "缺省可由公司代码带出" },
    { key: "requester", label: "申请人", kind: "text", helper: "公司域账号或姓名" },
    { key: "note", label: "备注", kind: "text", helper: "业务说明或用途" }
  ],
  PO: [
    { key: "vendor", label: "供应商", kind: "text", helper: "供应商编码或名称" },
    { key: "netPrice", label: "价格", kind: "money", helper: "订单单价" },
    { key: "currency", label: "币种", kind: "text", helper: "如 CNY/EUR" },
    { key: "deliveryDate", label: "交期", kind: "date", helper: "供应商承诺交期" },
    { key: "paymentTerms", label: "付款条件", kind: "text", helper: "如 N30" },
    { key: "purchaseOrg", label: "采购组织", kind: "text", helper: "SAP 采购组织" }
  ],
  GR: [
    { key: "quantity", label: "实收数量", kind: "number", unit: "EA", helper: "少收/超收请在这里调整" },
    { key: "storageLocation", label: "库位", kind: "text", helper: "如 0001" },
    { key: "batch", label: "批次", kind: "text", helper: "如适用" },
    { key: "serialNumber", label: "序列号", kind: "text", helper: "如适用" },
    { key: "movementType", label: "移动类型", kind: "text", helper: "默认 101 收货" }
  ],
  IV: [
    { key: "invoiceNumber", label: "发票号", kind: "text", helper: "供应商发票号" },
    { key: "amount", label: "发票金额", kind: "money", helper: "含税或按当前规则" },
    { key: "taxAmount", label: "税额", kind: "money", helper: "用于三单匹配" },
    { key: "taxCode", label: "税码", kind: "text", helper: "如 J1" },
    { key: "matchDifference", label: "匹配差异", kind: "money", helper: "采购订单、收货与发票差异" }
  ],
  PAYMENT: [
    { key: "proposalAmount", label: "建议付款金额", kind: "money", helper: "仅生成建议，付款由财务流程处理" },
    { key: "paymentDate", label: "建议付款日期", kind: "date", helper: "用于付款建议" },
    { key: "paymentTerms", label: "付款条件", kind: "text", helper: "如 N30" },
    { key: "blockReason", label: "冻结/释放说明", kind: "text", helper: "说明阻塞或释放原因" }
  ]
};

const waitingMessageByStage: Record<ProcureFlowStageName, string> = {
  PR: "请确认采购申请草稿字段",
  PO: "请确认供应商、价格和付款条件",
  GR: "需要人工确认库存影响",
  IV: "需要人工确认发票金额和三单匹配",
  PAYMENT: "需要人工确认付款建议金额和状态跟踪"
};

function nextActionByStatus(process: ProcureFlowProcess) {
  if (process.currentStatus === "Collecting") return "补充缺失信息后，系统会重新检查草稿。";
  if (process.currentStatus === "Checking") return "正在检查主数据、风险和操作权限。";
  if (process.currentStatus === "WaitingUser") return `确认或调整${stageMeta[process.currentStage].label}草稿，然后再执行。`;
  if (process.currentStatus === "Running") return "业务操作正在处理中，请勿重复提交。";
  if (process.currentStatus === "Done") {
    return process.currentStage === "PAYMENT" ? "查看付款建议状态和后续跟踪建议。" : "可以推进到下一业务阶段。";
  }
  return "查看错误解释，修正草稿后重试。";
}

const confirmationReasonByStage: Record<ProcureFlowStageName, string> = {
  PR: "",
  PO: "",
  GR: "GR affects inventory and needs user responsibility confirmation",
  IV: "Invoice verification affects AP accounting and needs user confirmation",
  PAYMENT: "Payment proposal needs user confirmation before downstream payment processing"
};

function getNextStage(stage: ProcureFlowStageName) {
  const index = procureFlowStages.indexOf(stage);
  if (index < 0) return undefined;
  return procureFlowStages[index + 1];
}

function deriveDemoStageInput(process: ProcureFlowProcess, nextStage: ProcureFlowStageName) {
  const currentInput = process.stages[process.currentStage]?.input ?? {};
  const poNumber = process.stages.PO?.sapResult?.documentNumber ?? "4500001234";

  if (nextStage === "PO") {
    return {
      purchaseRequisitionNumber: process.stages.PR?.sapResult?.documentNumber ?? "1000000010",
      vendor: currentInput.vendor ?? "V1000",
      material: currentInput.material ?? "HT-1000",
      quantity: currentInput.quantity ?? 5,
      plant: currentInput.plant ?? "1000"
    };
  }

  if (nextStage === "GR") {
    return {
      purchaseOrderNumber: poNumber,
      material: process.stages.PO?.input.material ?? "HT-1000",
      quantity: process.stages.PO?.input.quantity ?? 5,
      plant: process.stages.PO?.input.plant ?? "1000",
      storageLocation: "0001"
    };
  }

  if (nextStage === "IV") {
    return {
      invoiceNumber: "INV-2026-0001",
      purchaseOrderNumber: poNumber,
      amount: 6000,
      currency: "CNY"
    };
  }

  return {
    paymentProposalSource: process.stages.IV?.sapResult?.documentNumber ?? "5105600010",
    vendor: process.stages.PO?.input.vendor ?? "V1000",
    amount: process.stages.IV?.input.amount ?? 6000,
    currency: process.stages.IV?.input.currency ?? "CNY"
  };
}
