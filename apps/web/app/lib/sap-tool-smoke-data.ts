export type SapToolSmokeOption = {
  agentKey: "procure-flow";
  toolName: string;
  label: string;
  validationOrder: number;
  description: string;
  riskLevel: "low" | "medium";
  stage: "GR" | "PAYMENT";
  sapIntent: "read" | "write";
  commitRequired: boolean;
  realModeAllowed: boolean;
  input: Record<string, unknown>;
};

export const sapToolSmokeOptions: SapToolSmokeOption[] = [
  {
    agentKey: "procure-flow",
    toolName: "query_payment_status",
    label: "查询付款建议状态",
    validationOrder: 1,
    description: "只读验证 SAP endpoint、凭证、RETURN 标准化和业务结果展示，不执行付款。",
    riskLevel: "low",
    stage: "PAYMENT",
    sapIntent: "read",
    commitRequired: false,
    realModeAllowed: true,
    input: {
      vendor: "100012",
      proposalId: "PAY-PROP-2026-0001"
    }
  },
  {
    agentKey: "procure-flow",
    toolName: "simulate_goods_receipt",
    label: "模拟收货校验",
    validationOrder: 2,
    description: "验证收货字段和库存影响检查路径；仅模拟，不提交库存凭证。",
    riskLevel: "medium",
    stage: "GR",
    sapIntent: "read",
    commitRequired: false,
    realModeAllowed: true,
    input: {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    }
  }
];
