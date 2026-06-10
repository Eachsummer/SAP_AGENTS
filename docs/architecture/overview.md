# SAP Agent Platform Architecture

## Summary

This project implements a lightweight SAP Agent Platform for fixed, high-automation SAP business workflows. SAP ProcureFlow Agent is the first business application hosted on the platform. The first version is designed for DEV/Sandbox validation, not direct production automation.

The architecture intentionally avoids OA/BPM workflow engines in v1. Process control is handled by a shared Agent process runtime, business-specific Agent definitions, lightweight 5-state state machines, Business Tools, and explicit human checkpoints.

Formal development should start from the product and delivery guardrails in `docs/product/` and `docs/delivery/`. The architecture is intentionally paired with PRD, CI/CD, Agent evaluation, SAP mock, security, and operations documents so future code changes do not outgrow the governance model.

## System Architecture

```mermaid
flowchart TB
  User[业务用户<br/>公司域账号] --> Web[AI Web 门户<br/>Next.js]

  Web --> API[NestJS Backend API]
  API --> Platform[SAP Agent Platform<br/>/agent-processes]
  Platform --> Registry[Agent Registry]
  Platform --> Memory[Memory Manager]
  Platform --> Skills[Skill Registry]
  Registry --> Agent[ProcureFlow Agent<br/>first business app]
  Skills --> Agent
  Memory --> Agent
  Agent --> State[5状态状态机]
  Platform --> Tools[SAP Business Tool Registry]
  Platform --> MCP[MCP Adapter<br/>optional protocol layer]

  Tools --> PR[PR Tool]
  Tools --> PO[PO Tool]
  Tools --> GR[GR Tool]
  Tools --> IV[Invoice Tool]
  Tools --> Pay[Payment Tool]

  PR --> RFC[SAP RFC/SOAP Client]
  PO --> RFC
  GR --> RFC
  IV --> RFC
  Pay --> RFC

  MCP --> Tools
  RFC --> SAP[(S/4HANA On-Prem<br/>/sap/bc/soap/rfc)]
  API --> Audit[状态与审计记录]
```

## Runtime Flow

```text
用户自然语言输入
→ Web 门户提交请求
→ API 创建 Agent Process
→ Agent Registry 选择 ProcureFlow
→ Memory Manager 检索允许的流程/对话/偏好上下文
→ Skill Registry 选择字段抽取、解释、人工确认等能力包
→ LangGraph/状态机推进业务阶段
→ Agent 抽字段/校验/判断是否等待用户
→ SAP Business Tool 执行业务动作
→ sap-rfc.client.ts 调 /sap/bc/soap/rfc
→ 解析 SAP RETURN
→ 更新流程状态和前端展示
```

## Module Responsibilities

### `apps/web`

The AI Web Portal is the only user-facing entrypoint in v1.

Responsibilities:

- natural-language intake
- process status display
- structured draft preview
- human confirmation UI
- SAP result summary

It must not call SAP Tools or SAP endpoints directly.

### `apps/api`

The API owns process creation, Agent execution, SAP Tool orchestration, and future persistence.

Responsibilities:

- expose unified `/agent-processes` APIs
- route requests to registered business Agents
- retrieve permission-filtered memory context
- resolve Agent skills and allowed Business Tool sets
- run ProcureFlow Agent graph as the first application
- apply the 5-state model
- call SAP Business Tools
- record audit-relevant state
- optionally expose approved capabilities through MCP adapters

### `packages/shared`

Shared schemas and types live here when both Web and API need the same contract.

Responsibilities:

- platform Agent process/status contracts
- ProcureFlow stage/status constants
- SAP return/result types
- human confirmation types

## Architectural Constraints

- Agent logic is not a substitute for deterministic permission and risk rules.
- Memory is context, not authority. It must not decide approval, SAP authorization, payment execution, or commit behavior.
- Skills organize prompts, schemas, examples, evals, and allowed Tool lists. They must not execute SAP writes.
- MCP is an adapter protocol. It must not expose arbitrary BAPI/RFC selectors or bypass Business Tools.
- SAP transport is isolated behind `sap-rfc.client.ts`.
- Business Tools are the Agent-facing boundary.
- UI pages show business summaries, not raw SAP XML.
- Current architecture is v1 scaffold; real SAP production use requires explicit security, authorization, and BAPI validation work.
- New SAP agents should extend the platform through Agent definitions, shared process contract, Tool Registry, human checkpoints, and audit events.
- ProcureFlow is the first complete business application, not the entire platform.

## Current Implementation Notes

The current code has:

- a Next.js portal in `apps/web`
- a NestJS API in `apps/api`
- platform skeletons in `apps/api/src/platform`
- Memory Manager skeleton in `apps/api/src/platform/memory`
- Skill Registry skeleton in `apps/api/src/platform/skills`
- MCP Adapter skeleton in `apps/api/src/platform/mcp`
- a LangGraph adapter in `apps/api/src/procure-flow/procure-flow.graph.ts`
- a deterministic state machine in `apps/api/src/procure-flow/procure-flow.state-machine.ts`
- SAP Tool stubs in `apps/api/src/sap/sap-tools.registry.ts`
- a SOAP/RFC client in `apps/api/src/sap/sap-rfc.client.ts`

The Tool implementations are currently DEV/Sandbox-oriented and use mock results where real SAP BAPI mappings still need system-specific validation.
