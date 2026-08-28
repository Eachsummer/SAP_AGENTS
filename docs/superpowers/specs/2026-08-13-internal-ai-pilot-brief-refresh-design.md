# 内部 AI 试点综合说明更新设计

## 目标

根据当前可运行的 SAP Agent Platform 产品状态，更新 `docs/product/internal-ai-pilot-brief.md`，使文档既适合管理层汇报，也能准确指导后续 SAP DEV/Sandbox 落地。

## 已确认方案

采用“全部真实系统截图”方案：正文不再引用高保真原型图作为产品界面。原型图与视频仅在相关材料中保留链接，并明确属于历史设计参考。

## 截图范围

真实截图统一保存到 `docs/product/assets/internal-ai-pilot/`：

- `01-login-roles.png`：管理员与普通用户双角色登录。
- `02-user-workbench.png`：普通用户任务式工作台。
- `03-procure-flow-workbench.png`：采购助手、对话、阶段状态与业务草稿。
- `04-processes-and-tasks.png`：我的流程与待我确认，以流程列表为主图。
- `05-admin-system-config.png`：SAP 与 LLM 系统配置中心。
- `06-platform-capabilities.png`：Agent、Skill、Memory、MCP 与 Business Tool 治理。

截图不得包含 SAP 密码、LLM API Key、Authorization、裸 SOAP XML 或生产敏感信息。

## 文档更新口径

- 当前状态：Phase 0、1、2、3 已完成；Phase 4 SAP DEV/Sandbox Integration 进行中。
- 已实现：双角色登录与路由权限、普通用户工作台、采购助手、对话历史、阶段草稿人工修正、待确认、系统配置、平台能力治理、Tool IO 测试、Prisma 持久化边界、Docker Compose 基线。
- 尚未完成：公司 SSO、真实 SAP DEV/Sandbox 全量验证证据、生产写入、真实付款执行、完整 CI/CD 与生产观测治理。
- 当前实现与目标架构必须区分：PostgreSQL/Prisma 已具备实现；Redis/BullMQ、LangGraph 深度编排属于目标演进能力，不描述为已完整投入运行。
- SAP 接口仍保持 `Agent -> Business Tool -> sap-rfc.client.ts -> /sap/bc/soap/rfc -> BAPI/RFC` 边界。

## 验收

- 正文所有界面图片均来自当前运行系统。
- 所有图片相对链接存在。
- 文档不把 Phase 4 描述为完成。
- 文档不暗示生产 SAP、真实付款或企业 SSO 已投入使用。
- Mermaid 图与当前平台代码边界一致。
