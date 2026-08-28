# Frontend Component Spec

## Summary

This document defines the primary UI components for SAP Agent Platform and ProcureFlow. Components should follow the warm enterprise design system and remain business-dense without becoming SAP GUI clones.

## Platform Components

### Agent Catalog Card

Shows Agent name, status, supported business area, `agentKey`, and primary action. Future Agents must be visually distinct from active Agents.

### Unified Process Table

Shows process id, Agent, requester, current stage, status, risk, pending confirmation, updated time, and next action.

### Pending Confirmation Panel

Shows high-risk actions that need user decision. It should include business impact, risk reason, and clear confirm/cancel controls.

### SAP System Config Card

Admin-only component showing system name, environment, client, S/4HANA version, `/sap/bc/soap/rfc` status, write policy, mock mode, function whitelist summary, credential status, secret reference, owner team, and last health check.

It must not display raw SAP passwords, tokens, private keys, complete certificates, or full authorization headers.

Current implementation starts with `/admin`, which shows SAP DEV 300, TEST 600, and PROD 800 configuration cards from `GET /platform-config`. It supports switching the active SAP environment through `POST /platform-config/sap-systems/:systemKey/activate`.

### System Configuration Tabs

`/admin` uses one horizontal tab bar with `配置概览`, `SAP 环境`, `LLM 服务`, `连接与预检`, and `Phase 4 验收`. Only the active panel is rendered. The tab row scrolls within its own container on mobile and must not cause page-level horizontal overflow.

Business Tool parameter and mock IO testing belongs to the `Business Tools` tab under `/admin/platform-capabilities`; it is not duplicated in system configuration. `/admin` remains responsible for environment configuration, connection health, integration preflight, and Phase 4 evidence acceptance.

### SAP Environment Switcher

Admin-only control for choosing the active SAP environment. It must show display name, environment, client, endpoint, credential reference, BAPI/RFC allowance, mock/write/payment policy, and health status. The selected environment is copied into new process context for transparency.

### Phase 4 Evidence Store Health

Admin-only status summary in `/admin`. It calls `GET /sap-evidence-store-health` and presents one of three business-readable states: `Prisma 已就绪`, `内存模式`, or `Prisma 不可用`. It shows evidence count and the next remediation action, but never renders `DATABASE_URL`, database credentials, or raw driver errors. A configured Prisma driver is not shown as ready unless the evidence table is reachable.

### LLM Provider Config Card

Admin-only component showing provider name, environment, provider type, endpoint, model, allowed use cases, data policy, API key status, secret reference, owner team, and last health check.

It must not display raw API keys, bearer tokens, client secrets, or full authorization headers.

Current implementation starts with `/admin`, which shows OpenAI-compatible and Anthropic-compatible provider cards from `GET /platform-config`.

### LLM Provider Selector

Admin-only control for endpoint, API key secret reference, provider type, active model, and model options. It supports switching the active provider/model through `POST /platform-config/llm-providers/:providerKey/activate`.

### Connection Test Result

Shows reachability, authentication, service availability, client/model validity, whitelist status, latency, and readable failure reason. It should separate business-readable status from technical diagnostics.

Current mock implementation uses `POST /platform-config/test-connections` and does not call real SAP or real LLM credentials.

### Platform Capability Overview

Admin-only summary for `/admin/platform-capabilities`. It shows registered Agent count, registered Skill count, MCP exposed capability count, Memory policy status, and Business Tool boundary status.

The page uses one horizontal tab bar for Agent Registry, Skill Registry, Memory Policy, MCP Adapter, and Business Tools. Only the active tab panel is rendered so governance content is not presented as one long flat page. Agent, Skill, Memory, and MCP tabs are read-only and must not execute SAP Tools, call MCP tools, or reveal secrets.

### Agent Registry Panel

Shows registered platform Agents, including `agentKey`, display name, status, default stage, supported stages, and whether the Agent is active. For Phase 3, ProcureFlow is the only active business Agent.

### Skill Registry Panel

Shows registered Agent skills, display names, descriptions, and allowed business tool names. It should show `procure-flow.field-extraction`, `procure-flow.sap-return-explanation`, and `procure-flow.human-checkpoint-guidance` for ProcureFlow.

It must not show raw BAPI/RFC names, prompt bodies, raw model instructions, SAP credentials, or LLM API keys.

### Memory Policy Panel

Shows Memory categories and LLM visibility policy:

- Process Memory
- Conversation Memory
- User Preference Memory
- Domain Knowledge Memory
- Audit Memory

It should display `llm_allowed`, `redacted_required`, and `audit_only` in business-readable terms. It must make clear that Memory is context, not approval, SAP authorization, payment execution, or commit authority.

### MCP Exposure Panel

Shows MCP Client Adapter and MCP Server Adapter status as `planned`, `disabled`, or `safe exposure enabled` depending on the current implementation.

It may list safe MCP tool descriptors when available. It must not provide an arbitrary MCP console, raw `/sap/bc/soap/rfc` execution, raw BAPI/RFC selector, direct payment execution, or secret values.

### Business Tool Boundary Panel

Shows the approved Agent-facing Business Tools by business action name and their risk/confirmation posture. It should help administrators see that Agents call `create_purchase_requisition`, `post_goods_receipt`, or similar business actions rather than naked SAP function modules.

Technical BAPI/RFC mappings may be referenced only as implementation notes in SAP documentation, not as user-selectable UI controls.

### Business Tool IO Workbench

The Business Tools tab uses a master-detail layout: a compact Tool list on the left and one selected Tool test workspace on the right. The workspace loads the Tool's safe sample input, supports labeled field editing and JSON editing, and calls `POST /sap-tool-io-test` only after validating that the input is a JSON object.

Each Tool keeps its own draft and latest response. The response presents required-field checks, business object, document or proposal number, normalized messages, SAP environment summary, execution intent, and duration. A safe response object may be expanded for development diagnostics, but raw SOAP/XML, secrets, authorization headers, and arbitrary BAPI/RFC selectors remain forbidden. This is deterministic mock IO and must not be represented as real SAP execution.

## ProcureFlow Components

### Chat Panel

Primary intake surface. It supports user messages, Agent replies, follow-up questions, and send action. It must not become a minor sidebar in the main workbench.

### AI Chat Entry Panel

ProcureFlow-specific primary intake surface at `/agents/procure-flow`. It should be visually stronger than ordinary cards, with a dark AI panel, clear `AI 入口` label, user/Agent message contrast, quick actions, and first-entry examples. It belongs only inside the business Agent workbench, not the platform homepage.

### Process Status Bar

Shows PR, PO, GR, IV, and Payment stages with current status. It should use labels and color together, not color alone.

### Draft Preview

Shows structured fields extracted from chat. Required fields and missing fields must be clear.

### Stage Draft Editor

Shows editable business fields for the current ProcureFlow stage. It replaces raw JSON previews in the main user experience. PR, PO, GR, IV, and Payment proposal each expose different editable fields and risk notes. Saved edits update the local stage input and confirmation preview.

### AI Insight Panel

Shows what AI has already handled, what still needs the user, and the recommended next action. This prevents users from being stuck at a process id or status badge without knowing what to do.

### Human Confirmation Card

Shows action, risk, business impact, SAP target summary, and confirmation buttons. High-risk actions must not be hidden in secondary UI.

### SAP Result Summary

Shows SAP document number, normalized `RETURN`, source Tool, and next-step guidance. Raw XML is not shown by default.

### Business Result Card

Shows document number, business result, translated RETURN, and next-step guidance in business language.

### Technical Detail Toggle

Collapsed technical surface for concise execution summaries. It should be smaller than business panels, hidden by default, and should not expose raw XML or arbitrary BAPI/RFC selectors.

## Mobile Rules

- Stack panels in a single column.
- Keep chat input and confirmation buttons reachable.
- Avoid horizontal tables when cards are clearer.
- Do not rely on hover-only explanations.
