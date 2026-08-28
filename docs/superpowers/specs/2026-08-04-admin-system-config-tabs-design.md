# 系统配置中心 Tab 化设计

## 目标

将 `/admin` 从纵向堆叠的配置与验证页面整理为五个横向 Tab，在不改变现有 API、权限和安全边界的前提下，降低首屏信息密度并明确管理职责。

## 信息架构

- `配置概览`：当前生效 SAP/LLM、Mock 状态、连接摘要和生产边界。
- `SAP 环境`：DEV 300、TEST 600、PROD 800 的编辑、启用和 secret reference。
- `LLM 服务`：OpenAI-compatible、Anthropic-compatible 的地址、模型、Key 引用和启用状态。
- `连接与预检`：连接检查、SAP Health、只读 Tool preflight 和写入 Tool preflight。
- `Phase 4 验收`：Readiness、验证证据补录、Tool smoke、证据详情和交付报告。

`Business Tool IO Test` 已在 `/admin/platform-capabilities` 的 `Business Tools` Tab 提供，不在系统配置页重复维护。系统配置页提供明确跳转入口。

## 交互规则

- 默认打开 `配置概览`。
- 使用语义化 `tablist`、`tab` 和 `tabpanel`，支持清晰焦点态和 `aria-selected`。
- 桌面端横向排列；移动端允许 Tab 条横向滚动，不压缩文字。
- 仅渲染当前 Tab 内容，切换 Tab 不丢失当前页面 React 状态。
- 顶部“测试当前连接摘要”保留，并切换到 `连接与预检` 后展示结果。

## 安全与边界

- 不显示 SAP 密码、LLM API Key、token 或 Authorization header。
- 不增加裸 BAPI/RFC 选择器。
- PROD 800 默认禁用写入和付款执行。
- Tool IO 仍固定在平台能力治理页，不绕过 Business Tool Registry。

## 验收

- 五个 Tab 均可切换且只展示对应内容。
- SAP/LLM 编辑、启用、连接测试、preflight、smoke 和证据操作仍可用。
- 桌面和移动端无横向页面溢出；仅 Tab 条允许内部横向滚动。
