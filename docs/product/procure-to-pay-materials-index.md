# 采购到付款资料索引

本文整理 SAP 智能平台中“采购到付款”功能资料。当前功能在仓库内主要以 `ProcureFlow` 命名，业务链路为：

```text
采购申请 PR -> 采购订单 PO -> 收货 GR -> 发票校验 IV -> 付款建议/付款状态 PAYMENT
```

## 一页概览

| 主题 | 资料 | 用途 |
| --- | --- | --- |
| 产品范围 | [ProcureFlow PRD](procure-flow-prd.md) | 说明用户、业务旅程、功能需求、AI 责任边界和验收标准 |
| 平台定位 | [Internal AI Pilot Brief](internal-ai-pilot-brief.md), [Platform PRD](platform-prd.md) | 说明 ProcureFlow 在 SAP Agent Platform 中的试点价值和平台能力 |
| Agent 定义 | [ProcureFlow Agent](../agents/procure-flow.md) | 说明 Agent 注册信息、业务阶段和默认安全边界 |
| 状态机 | [ProcureFlow Agent State Machine](../agent/procure-flow-state-machine.md) | 说明每个业务阶段的生命周期和人机确认策略 |
| SAP 工具边界 | [SAP Business Tools](../sap/business-tools.md) | 说明业务工具、风险等级、默认执行方式和 BAPI/RFC 映射原则 |
| SAP 接入验证 | [SAP Integration Runbook](../sap/integration-runbook.md) | 说明 DEV/Sandbox 接入、健康检查、写入预检和验证证据 |
| 系统配置 | [Platform System Configuration](../platform/sap-system-configuration.md) | 说明 SAP 系统、LLM Provider、密钥引用和运行时上下文 |
| 前端原型 | [ProcureFlow Prototype Assets](../frontend/prototypes/procure-flow/README.md) | 查看工作台、PR、PO、GR、IV、付款建议和移动确认界面 |
| 验证样例 | [Phase 4 Tool Input Samples](../sap/phase4-tool-inputs/README.md) | 用于 Mock IO、真实读/模拟、DEV/Sandbox 写入验证 |

## 按业务阶段整理

| 阶段 | 业务动作 | 默认策略 | 主要资料 | 样例输入 |
| --- | --- | --- | --- | --- |
| PR | 创建采购申请 | 必填字段完整时可自动执行 | [PRD - PR Creation](procure-flow-prd.md), [Business Tools](../sap/business-tools.md) | [create_purchase_requisition.sample.json](../sap/phase4-tool-inputs/create_purchase_requisition.sample.json) |
| PO | 创建采购订单 | 低风险可自动执行；供应商、价格、付款条款不确定时需确认 | [PRD - PO Creation](procure-flow-prd.md), [Business Tools](../sap/business-tools.md) | [create_purchase_order.sample.json](../sap/phase4-tool-inputs/create_purchase_order.sample.json) |
| GR | 收货或收货模拟 | 实际过账默认人工确认；可先模拟 | [PRD - Goods Receipt](procure-flow-prd.md), [State Machine](../agent/procure-flow-state-machine.md) | [simulate_goods_receipt.sample.json](../sap/phase4-tool-inputs/simulate_goods_receipt.sample.json), [post_goods_receipt.sample.json](../sap/phase4-tool-inputs/post_goods_receipt.sample.json) |
| IV | 发票校验 | 默认人工确认 | [PRD - Invoice Verification](procure-flow-prd.md), [Business Tools](../sap/business-tools.md) | [verify_invoice.sample.json](../sap/phase4-tool-inputs/verify_invoice.sample.json) |
| PAYMENT | 付款建议和付款状态 | 只做建议/状态查询；v1 不执行真实付款 | [PRD - Payment Proposal And Status](procure-flow-prd.md), [Business Tools](../sap/business-tools.md) | [create_payment_proposal.sample.json](../sap/phase4-tool-inputs/create_payment_proposal.sample.json), [query_payment_status.sample.json](../sap/phase4-tool-inputs/query_payment_status.sample.json) |

## 功能边界

- AI 可以理解采购意图、抽取字段、追问缺失信息、解释 SAP `RETURN` 消息、给出下一步建议。
- AI 不负责授权判断、不绕过人工确认、不执行真实付款、不编造 SAP 单号、不决定写 BAPI 是否需要 commit。
- PR 和 PO 在 DEV/Sandbox 中可以更自动化；GR、IV、付款建议默认需要人工确认。
- Payment 阶段在 v1 只覆盖付款建议和付款状态跟踪，不覆盖真实付款执行。
- Agent 只能调用业务工具名，例如 `create_purchase_order`，不能直接选择任意 RFC/BAPI 名称。

## 技术实现入口

| 层级 | 路径 | 说明 |
| --- | --- | --- |
| API Agent | `apps/api/src/procure-flow/` | ProcureFlow Agent、服务、控制器、状态机和图编排 |
| API SAP 工具 | `apps/api/src/sap/` | SAP 执行器、工具注册、健康检查、写入预检、验证和证据管理 |
| Web 工作台 | `apps/web/app/agents/procure-flow/` | 采购到付款工作台页面和客户端状态 |
| Web 组件 | `apps/web/app/components/procure-flow-widgets.tsx` | 阶段、结果、确认和业务摘要组件 |
| 前端数据 | `apps/web/app/lib/procure-flow-data.ts` | 前端展示用的 ProcureFlow 数据结构和状态转换 |
| 共享模型 | `packages/shared/src/index.ts` | 平台和业务流程共享 schema |

## 前端资料

采购到付款专用原型图：

- [00-workbench-overview.png](../frontend/prototypes/procure-flow/00-workbench-overview.png): 工作台总览
- [01-pr-create.png](../frontend/prototypes/procure-flow/01-pr-create.png): PR 创建
- [02-po-create.png](../frontend/prototypes/procure-flow/02-po-create.png): PO 创建
- [03-gr-confirmation.png](../frontend/prototypes/procure-flow/03-gr-confirmation.png): 收货确认
- [04-invoice-verification.png](../frontend/prototypes/procure-flow/04-invoice-verification.png): 发票校验
- [05-payment-proposal-status.png](../frontend/prototypes/procure-flow/05-payment-proposal-status.png): 付款建议/状态
- [06-mobile-human-checkpoint.png](../frontend/prototypes/procure-flow/06-mobile-human-checkpoint.png): 移动端人工确认

平台级原型里也包含 ProcureFlow 入口：

- [SAP Agent Platform Prototype](../frontend/prototypes/sap-agent-platform/README.md)
- [03-procure-flow-app-detail.png](../frontend/prototypes/sap-agent-platform/03-procure-flow-app-detail.png)

## SAP 集成与验证资料

| 资料 | 重点 |
| --- | --- |
| [SAP Business Tools](../sap/business-tools.md) | 工具列表、风险等级、执行策略、已知或候选 BAPI/RFC 映射 |
| [SAP Integration Runbook](../sap/integration-runbook.md) | 从 Mock 切到 DEV/Sandbox 的接入和验证步骤 |
| [Phase 4 Tool Validation Checklist](../sap/phase4-tool-validation-checklist.md) | 工具级真实 SAP 验证闭环 |
| [SOAP/RFC API Reference](../sap/soap-rfc-api-ref.md) | `/sap/bc/soap/rfc` 调用方式和接口参考 |
| [SAP Landscape](../integration/sap-landscape.md) | S/4HANA 1709/2021 系统清单和待收集字段 |
| [SAP Mock Strategy](../integration/sap-mock-strategy.md) | Mock 成功、警告、错误、超时和 commit 模拟规则 |
| [Master Data Dependencies](../integration/master-data.md) | 物料、供应商、组织、税码、付款条款等主数据依赖 |

## 当前待确认事项

- PR 创建在不同 S/4HANA 版本中的最终 BAPI/RFC 映射。
- IV 是发票过账还是发票预制/暂存，以及对应接口。
- Payment proposal 的集成方式和状态查询口径。
- SAP 用户映射、最小权限和技术用户策略。
- DEV/Sandbox 真实写入验证的审批范围和证据留存方式。

## 推荐阅读顺序

1. 先读 [ProcureFlow PRD](procure-flow-prd.md)，明确业务范围和验收标准。
2. 再读 [ProcureFlow Agent](../agents/procure-flow.md) 和 [ProcureFlow Agent State Machine](../agent/procure-flow-state-machine.md)，理解流程状态和人工确认策略。
3. 接着读 [SAP Business Tools](../sap/business-tools.md)，明确 Agent 与 SAP 的安全边界。
4. 做 SAP 接入前，读 [SAP Integration Runbook](../sap/integration-runbook.md)、[Platform System Configuration](../platform/sap-system-configuration.md) 和 [Phase 4 Tool Input Samples](../sap/phase4-tool-inputs/README.md)。
5. 做演示或界面评审时，查看 [ProcureFlow 前端原型](../frontend/prototypes/procure-flow/README.md)。
