# 公司内部 AI 试点综合说明

## 一、试点背景与定位

本试点围绕 `SAP Agent Platform + SAP ProcureFlow Agent` 展开，目标是在公司内部探索一种可控、可审计、可扩展的 SAP 业务 Agent 建设方式。

它不是要替代 SAP，也不是要绕过现有权限、审批和内控体系，而是把 AI 放在“理解业务意图、整理结构化信息、辅助校验、解释系统结果、推进固定流程”的位置上，让高频、规则相对固定、人工重复操作较多的 SAP 流程先获得提效。

第一阶段选择采购到付款作为试点场景：

```text
采购申请 PR -> 采购订单 PO -> 收货 GR -> 发票校验 IV -> 付款建议/状态跟踪 Payment proposal/status
```

ProcureFlow 是平台上的第一个业务 Agent。平台本身沉淀通用能力，后续可扩展到库存、销售订单、财务、主数据等 SAP 主题 Agent。

## 二、当前业务痛点

### 1. SAP 操作门槛高

业务用户往往只知道“我要采购什么、什么时候要、给哪个部门用”，但不一定熟悉 SAP 字段、组织维度、事务路径和错误含义。流程启动依赖熟练人员经验，导致新手成本高、沟通反复多。

### 2. 信息从自然语言到 SAP 字段转换成本高

采购需求通常来自邮件、聊天、表格或口头说明，需要人工整理成公司代码、采购组织、物料、数量、交期、供应商、价格、税码等字段。这个过程重复、易错，而且很难沉淀为可复用能力。

### 3. 流程跨角色、跨阶段，状态不够直观

采购申请、采购订单、收货、发票校验、付款建议分别涉及不同角色。用户经常需要问“现在到哪一步了”“卡在哪里”“下一步谁处理”。传统系统里状态分散，缺少一个面向业务用户的统一流程视图。

### 4. SAP RETURN 消息对业务用户不友好

SAP 返回的错误、警告和技术信息通常不适合直接给业务用户阅读。用户需要依赖顾问或关键用户解释，导致异常处理链路变长。

### 5. 自动化与内控之间难平衡

采购和付款相关动作涉及金额、供应商、库存和财务影响，不能简单追求全自动。企业需要的是“能自动的自动、该确认的确认、所有动作可追溯”的受控自动化。

### 6. 单点脚本或流程自动化难扩展

如果每个场景都单独写脚本或机器人，后续会出现入口不统一、状态模型不统一、审计不统一、SAP 调用边界不统一的问题。公司需要的是平台化能力，而不是一次性自动化脚本。

## 三、试点目标与范围

### 试点目标

- 验证 AI 能否把自然语言采购需求转换为结构化 SAP 流程草稿。
- 验证 ProcureFlow 能否按固定流程推进 PR、PO、GR、IV、Payment proposal/status。
- 验证高风险动作能否通过统一人工确认机制控制。
- 验证 SAP Business Tool 和 `/sap/bc/soap/rfc` 集成方式是否可行。
- 验证平台能力是否可以复用到更多 SAP 业务 Agent。

### MVP 范围

包含：

- AI Web 门户
- 平台工作台
- Agent 目录
- 统一流程入口 `/agent-processes`
- ProcureFlow 业务 Agent
- 采购到付款主流程
- 人工确认节点
- SAP 执行结果摘要
- 审计事件记录
- Mock-first 流程验证
- DEV/Sandbox SAP 接入路径

不包含：

- OA/BPM 工作流引擎集成
- 生产 SAP 直接写入
- 真实自动付款执行
- 任意 BAPI/RFC 选择器
- LLM 直接决定审批、权限、付款和 COMMIT

## 四、整体解决方案

整体方案采用“平台层 + 业务 Agent 层 + SAP 工具层”的结构。

![SAP Agent Platform 工作台](../frontend/prototypes/sap-agent-platform/00-platform-workbench.png)

平台层负责统一入口、统一流程、统一确认、统一审计和统一 Tool 调度。业务 Agent 只负责自己的业务阶段、字段、规则和动作。ProcureFlow 是第一个接入平台的完整业务 Agent。

```mermaid
flowchart TB
  User[业务用户<br/>公司域账号] --> Web[AI Web 门户<br/>Next.js]
  Web --> API[NestJS Backend API]
  API --> Platform[SAP Agent Platform<br/>/agent-processes]
  Platform --> Registry[Agent Registry]
  Registry --> PF[SAP ProcureFlow Agent<br/>agentKey: procure-flow]
  PF --> Graph[LangGraph JS<br/>流程编排]
  Graph --> State[5 状态模型<br/>Collecting/Checking/WaitingUser/Running/Done/Error]
  Platform --> Tools[SAP Business Tool Registry]
  Tools --> PR[PR Tool]
  Tools --> PO[PO Tool]
  Tools --> GR[GR Tool]
  Tools --> IV[IV Tool]
  Tools --> Pay[Payment Proposal/Status Tool]
  PR --> RFC[sap-rfc.client.ts]
  PO --> RFC
  GR --> RFC
  IV --> RFC
  Pay --> RFC
  RFC --> SOAP[/sap/bc/soap/rfc]
  SOAP --> SAP[(S/4HANA On-Prem<br/>1709/2021)]
  Platform --> Audit[状态与审计记录]
```

## 五、平台能力与用户体验

### 平台入口

平台首页展示多个 SAP 业务 Agent、统一流程列表、待确认事项和 SAP 连接状态。用户不需要理解后台有多少技术服务，只需要从一个入口进入业务场景。

![Agent Catalog](../frontend/prototypes/sap-agent-platform/01-agent-catalog.png)

### 统一流程列表

所有 Agent 后续都进入统一流程视图。流程按照 `agentKey`、状态、风险、待确认事项进行筛选，便于用户和管理员追踪。

![统一流程列表](../frontend/prototypes/sap-agent-platform/02-unified-process-list.png)

### ProcureFlow 业务体验

ProcureFlow 保持“对话 + 结构化表单 + 流程状态 + 人工确认 + SAP 结果”的组合体验。聊天负责表达意图，表单负责确认事实，状态条负责显示进度，确认页负责权责确认，结果页负责解释 SAP 返回。

![ProcureFlow 应用详情](../frontend/prototypes/sap-agent-platform/03-procure-flow-app-detail.png)

![ProcureFlow 主流程工作台](../frontend/prototypes/procure-flow/00-workbench-overview.png)

移动端重点支持人工确认节点，让高风险动作可以在清晰上下文里完成确认。

![移动端人工确认](../frontend/prototypes/procure-flow/06-mobile-human-checkpoint.png)

互动 HTML 原型：

```text
docs/frontend/prototypes/sap-agent-platform/demo.html
```

宣发视频：

```text
docs/frontend/videos/procure-flow-agent-launch/renders/procure-flow-agent-launch-draft.mp4
```

## 六、AI 提效点

### 1. 自然语言理解

用户可以用业务语言发起需求，例如“帮我创建一张采购申请，采购 5 台笔记本电脑，下周到货”。AI 负责识别采购意图，并初步判断应进入 ProcureFlow。

### 2. 字段抽取与结构化

AI 将用户描述转换为结构化字段，包括物料、数量、单位、公司代码、采购组织、期望交货日期、申请人、供应商线索等。字段最终仍由 schema 和业务规则校验。

### 3. 缺失信息追问

当信息不足时，Agent 不直接执行，而是停在 `Collecting`，用最少问题追问缺失字段，减少来回沟通。

### 4. 主数据与风险检查辅助

在 `Checking` 阶段，系统检查必填字段、主数据、权限假设、风险等级和是否需要人工确认。AI 可以辅助解释检查结果，但不能单独决定高风险动作放行。

### 5. 流程推进建议

Agent 根据状态机给出下一步建议，例如“采购申请草稿已完整，可以进入创建”“收货会影响库存，需要确认后执行”。

### 6. SAP RETURN 人话解释

SAP `RETURN` 消息保留原始类型、代码和来源，同时由 AI 转换为业务用户能理解的解释和建议，例如“供应商被冻结，需要采购主数据维护后重试”。

### 7. 经验复用

采购、收货、发票和付款建议中的固定规则可以沉淀到 Tool、状态机、确认策略和 eval 用例中，减少对个别熟练人员的依赖。

## 七、技术架构与框架选型

### 前端框架

- `Next.js`
- `React`
- `TypeScript`
- `Tailwind`
- `shadcn/ui`

前端定位为企业 Agent 工作台，不是营销页，也不是 SAP GUI 替代品。前端只调用后端 API，不直接调用 Agent、Business Tool 或 SAP。

### 后端框架

- `NestJS`
- `TypeScript`

后端负责统一 API、流程创建、Agent 调度、Tool 调用、SAP 执行摘要和审计记录。

### Agent 框架

- 主编排：`LangGraph JS`
- 可参考生态：`LangChain JS`、`OpenAI Agents SDK JS`

LangGraph 负责流程编排，但确定性规则仍由状态机、schema、Tool check 和确认策略承担。

### Schema 与数据

- Schema：`Zod`
- 数据库：`PostgreSQL + Prisma`
- 队列：`Redis + BullMQ`

PostgreSQL 用于流程、阶段、消息、确认、SAP 执行和审计事件持久化。Redis/BullMQ 用于后续异步 Tool 执行、重试和队列管理。

### API 设计

平台统一入口：

```text
POST /agent-processes
GET /agent-processes/:id
POST /agent-processes/:id/confirm
```

创建流程时通过 `agentKey` 指定业务 Agent：

```json
{
  "agentKey": "procure-flow",
  "message": "创建一张采购申请，采购 5 台笔记本电脑",
  "requester": "company-user"
}
```

## 八、SAP 接口集成方式

SAP 集成采用自研 `sap-rfc.client.ts` 集中封装 `/sap/bc/soap/rfc`。Agent 不直接拼 SOAP/XML，也不直接调用裸 BAPI/RFC。

```mermaid
flowchart LR
  Agent[业务 Agent] --> Tool[Business Tool<br/>业务动作命名]
  Tool --> Check[check<br/>字段/主数据/风险/确认]
  Tool --> Execute[execute<br/>执行业务动作]
  Execute --> Client[sap-rfc.client.ts]
  Client --> SOAP[/sap/bc/soap/rfc]
  SOAP --> BAPI[SAP BAPI/RFC]
  BAPI --> Return[SAP RETURN]
  Return --> Normalize[标准化解析<br/>业务摘要 + 技术保留]
  Normalize --> Commit{写入成功<br/>需要提交?}
  Commit -->|是| BapiCommit[BAPI_TRANSACTION_COMMIT]
  Commit -->|否| Result[返回 Tool 结果]
  BapiCommit --> Result
```

集成原则：

- Business Tool 按业务动作命名，不按 BAPI 命名。
- SOAP/XML 逻辑只允许集中在 `sap-rfc.client.ts`。
- 写入型 BAPI 成功后，由 Tool/client 层处理 `BAPI_TRANSACTION_COMMIT`。
- SAP `RETURN` 必须标准化为业务可读消息，同时保留类型、代码、来源和时间。
- Payment 第一版只做付款建议和状态跟踪，不直接执行真实付款。

ProcureFlow 初始 Tool：

```text
create_purchase_requisition
create_purchase_order
simulate_goods_receipt
post_goods_receipt
verify_invoice
create_payment_proposal
query_payment_status
```

## 九、部署方式与环境规划

### 阶段化部署路径

```mermaid
flowchart LR
  Local[local<br/>本地开发<br/>Mock SAP] --> Dev[dev<br/>前后端联调<br/>Mock/DEV SAP]
  Dev --> Sandbox[sandbox<br/>SAP 验证<br/>非生产写入受控]
  Sandbox --> Staging[staging<br/>生产前演练<br/>默认禁用真实写入]
  Staging --> Review[prod readiness review<br/>安全/SAP Basis/业务审批]
  Review --> Prod[prod<br/>受控上线<br/>需单独批准]
```

### 本地与 DEV/Sandbox

第一阶段以本地和 DEV/Sandbox 为主：

- 本地使用 mock SAP Tool 跑通完整流程。
- DEV 环境验证 Web/API/Agent/DB/Queue 的联调。
- Sandbox 环境验证 `/sap/bc/soap/rfc`、BAPI/RFC 映射和 SAP RETURN 解析。

### 生产前要求

生产前必须完成：

- 身份与 SAP 用户映射策略
- SAP Basis 接入评审
- 安全与数据分级评审
- CI/CD 与回滚方案
- 审计留痕与保留策略
- 事故响应流程
- Payment 边界专项确认

### 部署形态

目标形态：

- Web 与 API 分离部署。
- PostgreSQL 作为持久化数据库。
- Redis/BullMQ 支持异步执行与重试。
- Secrets 由环境变量或企业 secrets manager 注入。
- 第一阶段推荐使用 Docker Compose 做 local/DEV/Sandbox 打包部署验证。
- Web、API、PostgreSQL、Redis 分容器部署，避免把前后端和基础设施塞进单个镜像。
- SAP 连接配置通过系统配置和 secret reference 管理，真实账号密码不进入镜像、compose 文件或 `.env.example`。
- 内部 LLM 连接也作为平台系统配置管理，只保存 endpoint、model、用途、健康状态和 API key secret reference，不在前端展示明文 API key。
- 平台配置中心分别维护 SAP 开发 300、测试 600、生产 800 的 IP/Base URL、Client、账号标识、密码 secret reference、`/sap/bc/soap/rfc` 路径和写入策略，并支持切换当前生效 SAP 环境。
- LLM Provider 预留 OpenAI-compatible 与 Anthropic-compatible 两类接入格式，支持维护请求地址、API key secret reference 和当前生效模型。
- 后续可从 Docker Compose 演进到 Kubernetes 部署。

```mermaid
flowchart LR
  Browser[用户浏览器] --> Web[sap-agent-web<br/>Next.js]
  Web --> API[sap-agent-api<br/>NestJS]
  API --> DB[(sap-agent-db<br/>PostgreSQL)]
  API --> Redis[(sap-agent-redis<br/>Redis)]
  API --> SAP[SAP DEV/Sandbox<br/>/sap/bc/soap/rfc]
```

## 十、实施路径

整体开发进度以 [Project Progress Swimlane](../delivery/project-progress-swimlane.md) 为总视图。项目不是单线串行地“先做完前端再做后端”或“先做完后端再做前端”，而是产品、设计、前端、后端、Agent、SAP、DevOps、安全和测试多条泳道协同推进。

推荐顺序是先冻结 PRD、原型、架构和风险边界，再以后端平台契约和 Mock API 打底，补齐 ProcureFlow Agent/Tool mock 业务闭环，随后前端基于真实 API 契约实现，再接 SAP DEV/Sandbox，最后做治理、CI/CD、部署和试点评审。当前 Phase 1 和 Phase 2 已完成，Phase 3 Web Portal Implementation 已进入开发。

```mermaid
flowchart TB
  P0[Phase 0<br/>架构与原型基线] --> P1[Phase 1<br/>Mock-first Platform MVP]
  P1 --> P2[Phase 2<br/>ProcureFlow Mock Flow]
  P2 --> P3[Phase 3<br/>Web Portal Implementation]
  P3 --> P4[Phase 4<br/>DEV/Sandbox SAP Integration]
  P4 --> P5[Phase 5<br/>Governance / CI/CD / Deployment]
  P5 --> P6[Phase 6<br/>Pilot Review / Multi-Agent Expansion]
```

### Phase 0：架构与原型基线

当前已完成：

- 平台架构文档
- ProcureFlow PRD
- 开发准入文档
- 前端原型图
- 互动 HTML demo
- 宣发视频
- SAP SOAP/RFC 接口参考

### Phase 1：Mock-first Platform MVP

当前状态：已完成平台 Mock API 基线。

目标是在不依赖真实 SAP 的情况下跑通产品闭环。

重点工作：

- 实现统一 `/agent-processes`。
- 注册 `agentKey = "procure-flow"`。
- 返回 SAP 系统配置和内部 LLM Provider 的 mock summary，不返回明文密钥。
- 记录流程创建、推进、确认等结构化审计事件。
- 保留内存流程存储；持久化在后续阶段落地。

### Phase 2：ProcureFlow Mock Flow

当前状态：已完成采购到付款 mock 主链路。

目标是在不依赖真实 SAP 写入的情况下跑通第一个业务 Agent 的完整体验。

重点工作：

- 实现 mock SAP Business Tools。
- 跑通 PR、PO、GR、IV、Payment proposal/status。
- PR/PO 低风险 mock 自动执行。
- GR/IV/Payment proposal 默认进入人工确认。
- Payment 只做付款建议和状态跟踪，不做真实付款执行。

### Phase 3：Web Portal Implementation

当前状态：已开始把 HTML 原型迁移为真实 Next.js 页面。

重点工作：

- 平台工作台
- Agent Catalog
- 统一流程列表
- ProcureFlow 工作台
- 人工确认页
- SAP 结果页
- SAP 系统配置和内部 LLM Provider 配置中心
- Docker Compose 打包部署基线验证，支持 Web/API/DB/Redis 一键启动

已完成的前端基线：

- 平台工作台、Agent Catalog、统一流程、ProcureFlow Agent 工作台、流程详情、人工确认和 SAP 结果页。
- 平台首页与 ProcureFlow 工作台已分离：`/` 只展示平台入口和运行概览，`/agents/procure-flow` 承载 AI 对话、阶段推进、业务草稿和确认操作。
- ProcureFlow 左侧 AI 对话区已强化为深色高对比入口，突出自然语言发起、字段解析、风险提示和下一步建议。
- `/admin` 系统配置中心展示 SAP DEV 300、TEST 600、PROD 800 三套环境，并支持切换当前生效 SAP 环境。
- `/admin` 预留 OpenAI-compatible 与 Anthropic-compatible 两类 LLM Provider，支持维护请求地址、API key secret reference 和当前生效模型。
- 连接检查摘要使用 mock health，不展示明文 SAP 密码或内部 LLM API key。
- 前端已具备完整 Mock-first 用户演示链路：从工作台创建 ProcureFlow 流程，推进 PR/PO，人工确认 GR/IV/Payment proposal，最后查看 Payment proposal/status 结果。
- Payment 页面和结果文案保持“付款建议与状态跟踪”边界，不展示或暗示直接执行真实付款。
- API 已抽出平台 `AgentProcessStore` 持久化边界，当前支持内存实现和 Prisma/PostgreSQL 流程快照实现；Docker/DEV 可通过 `AGENT_PROCESS_STORE=prisma` 启用持久化。

### Phase 4：DEV/Sandbox SAP Integration

目标是在非生产 SAP 环境验证真实接口。

重点工作：

- 连接 `/sap/bc/soap/rfc`。
- 验证 S/4HANA 1709/2021 BAPI/RFC 差异。
- 标准化 SAP `RETURN`。
- 验证写入成功后的 COMMIT。
- 产出 SAP DEV/Sandbox smoke test 证据。

### Phase 5：Governance / CI/CD / Deployment

目标是让试点具备可控运行能力。

重点工作：

- Agent eval 测试集
- CI/CD gate
- 权限映射
- 审计事件
- 数据分级
- LLM 数据策略
- 观测与告警
- 事故响应

### Phase 6：Pilot Review / Multi-Agent Expansion

目标是复盘内部试点效果，并验证平台复用能力。

候选方向：

- Inventory Agent
- Sales Order Agent
- Finance Agent
- Master Data Agent

新增 Agent 必须复用平台的 Agent Definition、Tool Registry、Human Checkpoints、Audit Events 和 `/agent-processes`。

### Production Readiness Review

目标不是默认上线，而是评估是否具备受控生产条件。

需要完成：

- 安全审批
- SAP Basis 审批
- 业务流程负责人签字
- 回滚与补偿流程
- 审计保留策略
- Payment 边界复核

## 十一、风险控制与边界

### 不替代 SAP

本项目不替代 SAP 主系统。SAP 仍是业务单据、权限、主数据和财务结果的系统事实来源。

### 不替代审批

本项目第一版不接 OA/BPM，也不把 AI 输出视为审批结果。高风险动作通过人工确认节点控制。

### 不直接执行真实付款

Payment 阶段只做付款建议和状态跟踪，不直接执行真实付款。

### 不暴露裸 BAPI/RFC

前端和 Agent 都不暴露任意 BAPI/RFC 选择器。所有 SAP 调用通过 Business Tool 和 `sap-rfc.client.ts`。

### LLM 不做关键决策

LLM 负责理解、抽取、追问、解释和建议；权限、确认、COMMIT、付款边界和高风险放行由代码、配置和人工确认控制。

### DEV/Sandbox 优先

当前项目仍按 Mock-first 与 DEV/Sandbox 路线推进，不暗示已经具备生产可用能力。

## 十二、试点验收指标

### 业务指标

- 用户能通过自然语言发起采购流程。
- 用户能看到结构化草稿和缺失字段。
- 用户能清楚知道流程当前阶段和下一步。
- 高风险动作能在确认页完成权责确认。
- SAP 错误能被解释为业务可理解语言。

### AI 指标

- 字段抽取准确率通过 eval 用例验证。
- 缺失字段能够触发追问。
- 不产生虚假的 SAP 单据号。
- 不把付款建议描述成真实付款完成。
- 不绕过人工确认策略。

### 技术指标

- `/agent-processes` 能创建、查询、确认流程。
- 状态机能覆盖 `Collecting -> Checking -> WaitingUser -> Running -> Done/Error`。
- SAP mock 成功、警告、业务错误、权限错误和超时场景可复现。
- DEV/Sandbox SAP 接口验证有 smoke test 证据。
- 构建、类型检查和测试通过。

### 风险控制指标

- GR、IV、Payment proposal 默认进入人工确认。
- SAP `RETURN` 保留类型、代码、来源和时间。
- Tool 执行、用户确认、状态流转有审计记录。
- Secrets 不进入源码、日志、前端包和原型资产。
- 生产写入需单独审批。

## 十三、后续扩展方向

ProcureFlow 验证成功后，平台可扩展到更多 SAP 主题：

- 库存：库存查询、库存转储、库存差异解释。
- 销售：销售订单创建、发货状态、开票状态。
- 财务：付款状态、应付应收查询、凭证解释。
- 主数据：供应商、物料、客户主数据维护草稿与校验。

扩展原则：

- 新 Agent 统一通过 `/agent-processes`。
- 新 Tool 仍按业务动作命名。
- 高风险动作默认人工确认。
- SAP 接口仍集中在 `sap-rfc.client.ts`。
- 每个 Agent 必须有 PRD、状态机、Tool 契约、eval 和安全边界。

## 十四、相关材料

- [SAP Agent Platform PRD](platform-prd.md)
- [SAP ProcureFlow Agent PRD](procure-flow-prd.md)
- [Product Roadmap](roadmap.md)
- [Architecture Overview](../architecture/overview.md)
- [Process Contract](../platform/process-contract.md)
- [ProcureFlow State Machine](../agent/procure-flow-state-machine.md)
- [SAP Business Tools](../sap/business-tools.md)
- [SOAP/RFC API Reference](../sap/soap-rfc-api-ref.md)
- [Frontend Design System](../frontend/design-system.md)
- [Interactive HTML Prototype](../frontend/prototypes/sap-agent-platform/demo.html)
- [ProcureFlow Prototype Images](../frontend/prototypes/procure-flow/README.md)
- [Launch Video](../frontend/videos/procure-flow-agent-launch/README.md)
