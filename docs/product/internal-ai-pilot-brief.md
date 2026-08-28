# 公司内部 AI 试点综合说明

> **项目状态（2026-08-13）**：`Phase 0-3 已完成，Phase 4 SAP DEV/Sandbox Integration 进行中`。当前系统可完成 Mock-first 业务演示和平台治理验证，但尚未取得真实 SAP DEV/Sandbox 全流程验收证据，不具备生产 SAP 写入和真实付款执行条件。

## 一、试点背景与定位

本试点围绕 `SAP Agent Platform + SAP ProcureFlow Agent` 展开，目标是在公司内部验证一套可控、可审计、可扩展的 SAP 业务智能协同方式。

项目不是用 AI 替代 SAP，也不是绕过现有权限、审批和内控体系。AI 负责理解业务意图、整理信息、追问缺失字段、解释系统结果和提示下一步；权限判断、风险规则、人工确认、SAP 提交和付款边界由确定性代码、平台配置和责任人控制。

首个业务应用选择采购到付款：

```text
采购申请 -> 采购订单 -> 收货 -> 发票校验 -> 付款建议/状态跟踪
```

ProcureFlow 是平台上的第一个业务 Agent。平台沉淀身份权限、统一流程、人工确认、Memory、Skill、MCP、Business Tool、SAP 接入、审计和配置治理能力，后续可扩展库存、销售、财务和主数据等 SAP 主题应用。

## 二、为什么值得开展试点

### 1. SAP 业务表达与系统操作之间存在门槛

业务用户通常知道“采购什么、数量多少、什么时候需要”，但不一定熟悉组织维度、主数据、事务路径和错误代码。流程启动依赖熟练人员经验，新用户学习成本高，沟通往返多。

### 2. 结构化录入重复且容易出错

邮件、聊天和表格中的采购需求，需要人工整理成物料、数量、工厂、采购组织、供应商、价格、税码和付款条件。大量时间消耗在重复转换和核对，而不是业务判断。

### 3. 跨阶段状态不够直观

采购申请、订单、收货、发票和付款建议由不同角色处理。用户经常需要询问“现在到哪一步、为什么停住、下一步做什么”，但传统信息分散在多个单据和界面。

### 4. 技术返回对普通用户不友好

SAP `RETURN`、SOAP Fault 和接口错误不适合直接展示给业务用户。缺少统一解释层，会延长异常定位和顾问支持链路。

### 5. 自动化与内控必须同时成立

采购、库存、应付和付款建议涉及真实业务影响，不能只追求无人化。企业需要“可自动的自动、重要动作先确认、结果全程留痕”。

### 6. 单点脚本难以形成公司级能力

每个场景单独开发脚本，会造成入口、状态、权限、审计和 SAP 调用方式不一致。平台化建设可以让后续 Agent 复用同一套安全边界和交付规范。

## 三、试点目标、范围与当前结论

### 试点目标

- 验证自然语言能否生成可核对、可修改的 SAP 业务草稿。
- 验证固定流程能否通过状态机、Business Tool 和人工确认受控推进。
- 验证普通用户与管理员能否使用不同入口和权限完成协同与治理。
- 验证 `/sap/bc/soap/rfc`、标准 BAPI/RFC 封装、`RETURN` 解析和 COMMIT 策略。
- 验证平台能力能否复用于更多 SAP 业务 Agent。

### 当前已实现

- 管理员和普通用户双角色登录、路由隔离与操作权限基线。
- 普通用户任务式工作台、采购助手、我的流程和待我确认。
- AI 对话、新对话、历史对话、流程恢复和流式消息接口。
- 采购申请到付款建议五阶段 Mock 流程。
- 每阶段业务草稿、人工字段修正、风险说明和下一步建议。
- 收货、发票校验和付款建议默认人工确认。
- SAP/LLM 系统配置中心和生效配置切换。
- Agent、Skill、Memory、MCP 和 Business Tool 治理视图。
- 7 个 ProcureFlow Business Tool 的独立输入/输出测试入口。
- 内存与 Prisma/PostgreSQL 两类流程存储边界。
- Docker Compose 的 Web、API、PostgreSQL、Redis 多容器基线。
- Phase 4 SAP 健康检查、预检、证据导入、验收报告和审计脚本。

### 当前尚未完成

- 公司域账号/SSO 与正式 SAP 用户映射。
- 真实 SAP DEV/Sandbox 七个 Business Tool 的完整审核证据。
- S/4HANA 1709/2021 各系统的字段结构和函数白名单最终确认。
- 生产 SAP 写入、生产级密钥系统和正式发布审批。
- 真实付款执行。本项目当前和规划中的 MVP 都只做付款建议与状态跟踪。
- 完整 CI/CD、生产监控告警、容量设计和事故演练。

## 四、当前产品形态

以下图片均截取自当前可运行系统，不是设计原型。

### 1. 角色化登录

当前试点提供管理员和普通用户两个角色。普通用户进入采购协同功能；管理员额外维护 SAP/LLM 配置、平台能力和 Phase 4 验证信息。正式上线前需要将当前试点身份方式替换为公司 SSO。

![双角色登录](assets/internal-ai-pilot/01-login-roles.png)

### 2. 普通用户工作台

首页不展示接口、模型、Tool 或测试状态，而是围绕“发起需求、继续处理、待我确认、需要处理”组织信息。用户从业务任务出发，不需要理解平台内部实现。

![普通用户采购协同工作台](assets/internal-ai-pilot/02-user-workbench.png)

### 3. ProcureFlow 采购助手

ProcureFlow 采用三栏业务工作台：左侧对话表达需求和查看历史，中间展示阶段、智能协同进展和单据结果，右侧展示可修改的业务草稿与确认操作。技术详情对普通用户默认隐藏。

![ProcureFlow 采购到付款助手](assets/internal-ai-pilot/03-procure-flow-workbench.png)

### 4. 我的流程与待确认

流程列表用业务阶段、用户可理解的状态和下一步组织信息。待确认事项独立汇总，用户可以回到原流程修改草稿后再确认，避免“只给一个确认按钮而没有业务上下文”。

![我的流程](assets/internal-ai-pilot/04-processes-and-tasks.png)

### 5. 系统配置中心

管理员维护 SAP 开发 300、测试 600、生产 800 环境，以及 OpenAI-compatible、Anthropic-compatible LLM Provider、请求地址、模型和密钥引用。页面只展示脱敏摘要，不回显密码或 API Key 明文。

![平台系统配置中心](assets/internal-ai-pilot/05-admin-system-config.png)

### 6. 平台能力治理

管理员可查看 Agent Registry、Skill Registry、Memory Policy、MCP Adapter 和 Business Tools。MCP 只暴露安全能力摘要，Business Tool 可独立验证输入和 Mock 输出，但不能由页面任意选择裸 BAPI/RFC。

![平台能力治理](assets/internal-ai-pilot/06-platform-capabilities.png)

## 五、用户侧业务流程与 AI 参与方式

```mermaid
flowchart LR
  Need[用户描述采购需求] --> Understand[AI 理解并整理业务信息]
  Understand --> Draft[生成采购申请草稿]
  Draft --> Edit[用户核对或修改]
  Edit --> Check[规则与风险检查]
  Check --> PR[采购申请]
  PR --> PO[采购订单]
  PO --> GR{收货确认}
  GR --> IV{发票校验确认}
  IV --> Pay{付款建议确认}
  Pay --> Track[付款建议与状态跟踪]
```

AI 的参与不是一次字段抽取，而是贯穿业务阶段：

- **理解需求**：判断采购意图，识别物料、数量、工厂、交期等信息。
- **组织草稿**：将自然语言转换为结构化、可编辑的阶段草稿。
- **主动追问**：缺字段或低置信信息时停下并要求补充。
- **风险解释**：说明库存、应付、金额差异和付款建议影响。
- **流程引导**：明确为什么停在当前阶段、用户能做什么、下一步会发生什么。
- **结果解释**：把系统返回转换为业务语言，同时保留受控技术证据供管理员排查。
- **对话连续性**：通过新对话、历史对话和流程关联恢复上下文。

AI 不负责：

- 授予 SAP 权限或代替审批。
- 绕过人工确认。
- 决定写入动作是否 COMMIT。
- 发明 SAP 单据号。
- 直接执行真实付款。

## 六、平台总体架构

```mermaid
flowchart TB
  User[普通用户 / 管理员] --> Web[Next.js + React Web Portal]
  Web --> API[NestJS Backend API]

  API --> Auth[角色与路由权限]
  API --> Runtime[Agent Process Runtime]
  API --> Config[SAP / LLM 配置中心]

  Runtime --> Registry[Agent Registry]
  Registry --> PF[ProcureFlow Agent]
  Runtime --> Memory[Memory Manager]
  Runtime --> Skills[Skill Registry]
  Runtime --> Checkpoint[Human Checkpoints]
  Runtime --> Tools[Business Tool Registry]
  Runtime --> Audit[审计与执行证据]

  Tools --> SapClient[sap-rfc.client.ts]
  SapClient --> SOAP[/sap/bc/soap/rfc]
  SOAP --> SAP[(SAP S/4HANA On-Prem)]

  API --> Store[(PostgreSQL / Prisma<br/>可选内存实现)]
  API --> Queue[(Redis / BullMQ<br/>目标异步执行能力)]
  API --> MCP[MCP Adapter<br/>安全能力描述]
  API --> LLM[OpenAI / Anthropic-compatible LLM]
```

### 当前实现与目标演进

| 能力 | 当前状态 | 后续目标 |
| --- | --- | --- |
| Web/API | Next.js 与 NestJS 已运行 | 企业部署、容量与高可用 |
| Agent Runtime | 统一 `/agent-processes`、确定性状态机已实现 | 按场景深化 LangGraph 编排与恢复 |
| 数据持久化 | 内存与 Prisma/PostgreSQL Store 已实现 | 数据迁移、备份、保留与归档 |
| 队列 | Docker 基线含 Redis | BullMQ 异步 Tool、重试和队列观测 |
| LLM | Provider 配置与流式聊天适配已实现 | 企业模型评测、限流和数据策略审批 |
| Memory/Skill/MCP | 代码骨架、API 摘要和治理页面已实现 | 持久化管理、版本与安全接入 |
| SAP | Mock、Client、Tool、预检和证据链已实现 | 完成真实 DEV/Sandbox 七 Tool 验证 |

## 七、技术框架与工程结构

### 前端

- `Next.js + React + TypeScript`
- 企业工作台式信息架构
- 暖色画布、珊瑚主操作、深色 AI 对话入口
- 业务结果优先，技术细节默认折叠
- 普通用户与管理员导航分离

### 后端与契约

- `NestJS + TypeScript`
- `Zod` 负责共享请求、响应与流程 schema
- 统一流程入口 `/agent-processes`
- `AgentProcessStore` 隔离内存与 Prisma 实现
- 确定性规则负责状态、确认、权限、幂等和提交边界

### Agent 平台能力

- `Agent Registry`：注册 ProcureFlow 和后续业务 Agent。
- `Skill Registry`：组织提示词引用、schema、示例、eval 和允许调用的 Business Tool。
- `Memory Manager`：区分流程、对话、用户偏好、领域知识和审计 Memory，并控制 LLM 可见性。
- `MCP Adapter`：提供安全能力描述或企业 AI 接入，不开放任意 SAP 调用。
- `Human Checkpoints`：高影响动作必须形成明确确认记录。
- `Business Tool Registry`：按业务动作管理 SAP 能力。

### 数据与基础设施

- `PostgreSQL + Prisma`：流程、配置和 Phase 4 证据的目标持久化方式，当前已具备实现与本地验证。
- `Redis + BullMQ`：异步执行、重试和队列管理的目标能力，尚未作为当前同步主链路的必需条件。
- `Docker Compose`：当前推荐的 local/DEV/Sandbox 部署验证方式。
- `Kubernetes`：后续企业部署演进方向，不属于当前已交付能力。

## 八、SAP 接口集成方式

所有标准 RFC/BAPI 必须先封装成 Agent 可调用的 Business Tool。Agent 不直接选择 `BAPI_*`、`RFC_*`，也不拼 SOAP/XML。

```mermaid
flowchart LR
  Agent[业务 Agent] --> Skill[Skill / Memory Context]
  Skill --> Tool[Business Tool]
  Tool --> Check[字段、风险、权限与确认检查]
  Check --> Confirm{需要人工确认?}
  Confirm -->|是| Human[用户确认当前草稿]
  Confirm -->|否| Execute[执行 Tool]
  Human --> Execute
  Execute --> Client[sap-rfc.client.ts]
  Client --> SOAP[/sap/bc/soap/rfc]
  SOAP --> Function[SAP BAPI / RFC]
  Function --> Normalize[RETURN / Fault 标准化]
  Normalize --> Commit{业务成功且需要提交?}
  Commit -->|是| Tx[BAPI_TRANSACTION_COMMIT]
  Commit -->|否| Result[业务结果]
  Tx --> Result
  Result --> Audit[审计与用户可读解释]
```

ProcureFlow 首批 Business Tool：

```text
create_purchase_requisition
create_purchase_order
simulate_goods_receipt
post_goods_receipt
verify_invoice
create_payment_proposal
query_payment_status
```

已建立的安全规则：

- `check()` 不写 SAP，只检查输入、风险和确认条件。
- `execute()` 才能进入 SAP Client。
- HTTP 200 不等于业务成功，必须解析 `RETURN` 和 SOAP Fault。
- `E/A` 业务错误或传输异常不执行 COMMIT。
- 只有业务成功且需要持久化的写入动作才执行 COMMIT。
- Tool 输出包含业务单据号、标准化消息和下一步建议。
- Payment Tool 只生成付款建议或查询状态，不执行付款运行。
- MCP 不能绕过 Business Tool、确认、审计和 SAP Client 边界。

## 九、系统配置、身份与数据安全

### SAP 环境配置

系统配置中心分别维护开发 300、测试 600、生产 800 的：

- 系统名称、环境类型、Base URL/IP 和 Client。
- `/sap/bc/soap/rfc` 路径。
- 账号标识与密码 Secret Reference。
- Mock、写入和付款执行开关。
- 允许的受控业务能力范围。
- 当前生效环境和健康检查摘要。

生产 800 默认禁止真实写入和付款执行。切换配置不会自动获得 SAP 权限，也不会把历史流程切换到新系统；新流程会快照创建时的生效配置。

### LLM Provider 配置

平台预留 OpenAI-compatible 与 Anthropic-compatible 两类协议，维护 Base URL、模型名称、允许用途、健康状态和 API Key Reference。页面和 API 不回显 API Key 明文。

### 身份与角色

当前试点角色：

- **普通用户**：采购助手、本人流程、本人待确认和业务结果。
- **管理员**：上述能力，以及 SAP/LLM 配置、平台能力治理和 Phase 4 验证入口。

当前登录为试点 Mock 身份。生产前必须对接公司 SSO，并明确域账号、平台角色与 SAP 用户/授权的映射关系。

### 数据与 Memory 边界

- 密码、API Key、Token、Authorization Header 和原始凭证不进入前端状态和普通日志。
- 只有标记为 LLM-safe 的 Memory 可以进入模型上下文。
- Audit Memory 只用于留痕和支持，不作为批准或放行依据。
- 对话、供应商、金额、发票和付款建议按数据分级控制保留与脱敏。

## 十、部署方式与环境路径

当前 Docker 形态采用多容器而不是单镜像：

```mermaid
flowchart LR
  Browser[用户浏览器] --> Web[sap-agent-web<br/>Next.js]
  Web --> API[sap-agent-api<br/>NestJS]
  API --> DB[(sap-agent-db<br/>PostgreSQL)]
  API --> Redis[(sap-agent-redis<br/>Redis)]
  API --> LLM[内部 LLM Endpoint]
  API --> SAP[SAP DEV/Sandbox<br/>/sap/bc/soap/rfc]
```

环境推进路径：

```mermaid
flowchart LR
  Local[Local<br/>Mock-first] --> Dev[DEV<br/>平台联调]
  Dev --> Sandbox[SAP DEV/Sandbox<br/>真实接口验证]
  Sandbox --> Staging[Staging<br/>生产前演练]
  Staging --> Review[安全 / Basis / 业务评审]
  Review --> Prod[受控生产上线]
```

生产部署前需要补齐镜像仓库、CI/CD、Secret Manager、网络策略、数据库备份、迁移、观测、告警、审计保留、回滚和事故响应。

## 十一、实施进展与下一步

### 当前阶段

```mermaid
flowchart LR
  P0[Phase 0<br/>PRD / 架构 / 原型<br/>已完成] --> P1[Phase 1<br/>Platform Mock API<br/>已完成]
  P1 --> P2[Phase 2<br/>ProcureFlow Mock Flow<br/>已完成]
  P2 --> P3[Phase 3<br/>Web Portal<br/>已完成]
  P3 --> P4[Phase 4<br/>SAP DEV/Sandbox<br/>进行中]
  P4 --> P5[Phase 5<br/>治理 / CI/CD / 部署]
  P5 --> P6[Phase 6<br/>试点评审 / 多 Agent]
```

### Phase 4 已完成的工程准备

- SAP RFC/SOAP Client、Business Tool Registry 和七个 Tool 输入/输出契约。
- SAP Health、只读预检、写入预检和受控写入验证入口。
- SOAP Fault、业务错误、传输错误和 COMMIT 错误的失败关闭策略。
- Phase 4 证据导入、批量导入、持久化检查、完成度审计和交付报告。
- SAP Basis 映射审计、示例输入导出、只读 Smoke 和交接包脚本。

### Phase 4 当前阻断项

- 真实 DEV/Sandbox Endpoint、Client、网络和凭证桥接需要由 SAP Basis 提供并审核。
- 七个 Tool 需要逐项核对真实函数、字段结构、白名单和业务结果。
- 写入 Tool 需要在非生产环境验证确认、`RETURN` 和 COMMIT 行为。
- 证据必须经过业务负责人和 SAP 技术负责人复核后才能关闭 Phase 4。

### 推荐后续顺序

1. 先完成只读 `query_payment_status` 或安全模拟类 Tool 的真实连接验证。
2. 逐项验证采购申请、采购订单、收货、发票校验和付款建议。
3. 固化 SAP 1709/2021 差异与主数据测试基线。
4. 完成 Agent Eval、CI/CD、审计、观测、Secret Manager 和回滚演练。
5. 组织内部试点，采集业务时间、错误率和支持成本数据。
6. 根据试点结果决定是否扩展 Inventory、Sales、Finance 或 Master Data Agent。

## 十二、风险控制与治理边界

- **不替代 SAP**：SAP 仍是业务单据、权限、主数据和财务结果的事实来源。
- **不替代审批**：AI 输出不构成审批结果，当前也不接 OA/BPM。
- **不直接付款**：Payment 只做建议和状态跟踪。
- **不暴露裸接口**：前端、Agent、Skill 和 MCP 均不能开放任意 BAPI/RFC 选择器。
- **LLM 不做关键放行**：权限、确认、COMMIT、付款和高风险策略由代码与人工控制。
- **配置不等于授权**：选中某个 SAP 环境或填写 LLM 配置，不代表网络、凭证、权限和业务验证已经通过。
- **非生产优先**：Phase 4 只允许 DEV/Sandbox 验证，生产写入保持关闭。
- **失败关闭**：接口响应不完整、SOAP Fault、`RETURN E/A`、确认版本不一致或幂等冲突时不继续写入。

## 十三、试点验收指标

### 业务体验

- 用户能通过一句业务语言发起采购需求。
- 用户能看懂并修改每阶段草稿。
- 用户明确知道当前阶段、停止原因和下一步。
- 高影响动作有上下文、影响说明和人工确认。
- 用户看到业务结果，而不是默认看到 JSON、命令行或裸 SAP 消息。

### AI 质量

- 字段抽取、缺失追问和结果解释通过固定 Eval 数据集。
- 超出业务范围时不擅自创建流程或调用 Tool。
- 不生成虚假单据号，不把建议描述成执行结果。
- 对话恢复后保持同一用户、流程和历史消息边界。

### 技术与 SAP

- `/agent-processes` 支持创建、查询、草稿更新、检查、确认和推进。
- 状态转换、幂等、确认版本和写入提交有自动化测试。
- 七个 Business Tool 均有输入/输出契约和独立测试入口。
- 真实 DEV/Sandbox 验证形成可追溯证据和 SAP Basis/业务签字。
- `npm test`、`npm run typecheck` 和 `npm run build` 持续通过。

### 安全与运维

- 普通用户无法访问管理员配置和平台治理页面。
- Secret 不进入源码、前端包、日志、截图和交付文档。
- 关键配置切换、人工确认和 Tool 执行可审计。
- 生产上线前完成 CI/CD、观测、告警、备份、回滚和事故响应演练。

### 价值度量建议

- 从提出采购需求到生成合格草稿的平均耗时。
- 每张单据人工录入字段数和修改次数。
- 缺字段往返次数与一次完整率。
- SAP 异常平均解释和修复时间。
- 采购关键用户/顾问支持工时变化。
- 自动推进率、人工确认率和异常率。

## 十四、后续扩展方向

ProcureFlow 验证成功后，可按价值、风险和接口成熟度评估：

- **库存协同**：库存查询、补货建议、库存转储和差异解释。
- **销售协同**：销售订单创建、交期解释、发货和开票状态。
- **财务协同**：应付应收查询、付款状态和凭证解释。
- **主数据协同**：供应商、物料和客户主数据草稿与校验。

新 Agent 必须通过 `Agent Definition + Skill + Memory Policy + Business Tools + State Machine + Human Policy + Eval` 接入统一平台，不得为每个主题复制一套独立基础设施。

## 十五、相关材料

- [SAP Agent Platform PRD](platform-prd.md)
- [SAP ProcureFlow Agent PRD](procure-flow-prd.md)
- [Product Roadmap](roadmap.md)
- [Project Progress Swimlane](../delivery/project-progress-swimlane.md)
- [Architecture Overview](../architecture/overview.md)
- [Process Contract](../platform/process-contract.md)
- [Memory Management](../platform/memory-management.md)
- [Skill Registry](../platform/skill-registry.md)
- [MCP Adapter](../platform/mcp-adapter.md)
- [SAP Business Tools](../sap/business-tools.md)
- [SOAP/RFC API Reference](../sap/soap-rfc-api-ref.md)
- [SAP Integration Runbook](../sap/integration-runbook.md)
- [Docker Deployment](../devops/docker-deployment.md)
- [Testing And Verification](../testing/testing-and-verification.md)
- [历史设计原型](../frontend/prototypes/procure-flow/README.md)
- [历史互动原型](../frontend/prototypes/sap-agent-platform/demo.html)
- [项目宣发视频说明](../frontend/videos/procure-flow-agent-launch/README.md)
