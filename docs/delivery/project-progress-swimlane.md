# Project Progress Swimlane

## Summary

This document is the overall progress view for SAP Agent Platform and its first business application, SAP ProcureFlow Agent. It answers:

- what has been completed
- what should happen next
- which workstreams move in parallel
- what must be updated after each phase

Current status:

```text
Phase 0: PRD / architecture / prototype baseline -> Done
Phase 1: Platform Mock API -> Done
Phase 2: ProcureFlow Mock Flow -> Done
Phase 3: Web Portal Implementation -> In Progress
Next recommended work: frontend platform capabilities governance page, API error states, Prisma persistence smoke in Docker, and SAP DEV/Sandbox preparation
```

The project should not be built as a simple serial chain of `PRD -> frontend -> backend`. The safer order is:

```text
PRD / prototype / architecture freeze MVP scope
-> backend platform contract and Mock API foundation
-> frontend implementation against real API contracts
-> Agent / Tool / state machine business loop
-> SAP DEV/Sandbox integration
-> governance, CI/CD, deployment, observability hardening
```

Frontend and backend can move in parallel, but both must share the same PRD, prototype, API contract, and platform boundary.

## Phase Overview

| Phase | Status | Primary Goal | Exit Criteria |
| --- | --- | --- | --- |
| Phase 0: PRD / Architecture / Prototype Baseline | Done | Freeze MVP scope and production-facing boundaries | PRD, internal pilot brief, architecture, prototype, video, system config, Docker baseline, and delivery docs exist |
| Phase 1: Platform Mock API | Done | Establish platform runtime contract | `/agent-processes`, Agent Registry, Process Service, SAP/LLM config mock, confirmation, and mock process work |
| Phase 2: ProcureFlow Mock Flow | Done | Run full PR to Payment proposal/status flow without real SAP | PR/PO/GR/IV/Payment proposal mock Tools and state transitions pass tests |
| Phase 3: Web Portal Implementation | In Progress | Turn prototype into real Next.js pages | Platform workbench, Agent catalog, process list, ProcureFlow, confirmation, result, admin config, and platform capabilities pages use API contracts |
| Phase 4: SAP DEV/Sandbox Integration | Planned | Validate non-production SAP connectivity | `/sap/bc/soap/rfc`, BAPI/RFC mapping, RETURN parsing, and COMMIT behavior have smoke evidence |
| Phase 5: Governance / CI/CD / Deployment | Planned | Harden controlled pilot operation | Agent eval, CI/CD, Docker build, observability, audit, security, and rollback gates are active |
| Phase 6: Pilot Review / Multi-Agent Expansion | Planned | Decide scale-up path | Pilot evidence is reviewed and next SAP Agent candidates are prioritized |

## Swimlane

```mermaid
flowchart LR
  subgraph Product[产品 / 业务]
    P0[Phase 0<br/>PRD、内部试点说明、MVP 范围] --> P1[Phase 1<br/>确认平台 API 与 Mock 范围]
    P1 --> P2[Phase 2<br/>确认 ProcureFlow 业务闭环]
    P2 --> P3[Phase 3<br/>验收真实页面体验]
    P3 --> P4[Phase 4<br/>参与 SAP DEV/Sandbox 验证]
    P4 --> P5[Phase 5<br/>试点准入与风险评审]
    P5 --> P6[Phase 6<br/>复盘与多 Agent 扩展决策]
  end

  subgraph Design[设计 / 原型]
    D0[Phase 0<br/>原型图、HTML demo、视频] --> D3[Phase 3<br/>跟随真实页面做体验校准]
    D3 --> D6[Phase 6<br/>沉淀多 Agent 设计模式]
  end

  subgraph Frontend[前端]
    F0[Phase 0<br/>设计系统、路由、组件规范] --> F1[Phase 1<br/>对齐 API contract]
    F1 --> F3[Phase 3<br/>Next.js 平台门户实现]
    F3 --> F5[Phase 5<br/>浏览器 QA、可访问性、配置页验收]
  end

  subgraph Backend[后端平台]
    B0[Phase 0<br/>平台架构、process contract] --> B1[Phase 1<br/>/agent-processes、Registry、Process Service]
    B1 --> B2[Phase 2<br/>Mock process、confirmation、audit]
    B2 --> B4[Phase 4<br/>SAP client 接入]
    B4 --> B5[Phase 5<br/>队列、观测、部署加固]
  end

  subgraph Agent[Agent / Tool]
    A0[Phase 0<br/>状态机、Tool contract、prompt 边界] --> A1[Phase 1<br/>Mock Agent definition]
    A1 --> A2[Phase 2<br/>PR/PO/GR/IV/Payment mock Tools]
    A2 --> A4[Phase 4<br/>真实 BAPI/RFC 映射]
    A4 --> A5[Phase 5<br/>Agent eval 与失败模式加固]
  end

  subgraph SAP[SAP / Basis]
    S0[Phase 0<br/>SOAP/RFC 参考、Landscape 模板] --> S4[Phase 4<br/>DEV/Sandbox endpoint、client、账号、白名单]
    S4 --> S5[Phase 5<br/>权限、审计、回滚、生产准入]
  end

  subgraph DevOps[DevOps / 安全]
    O0[Phase 0<br/>Docker、环境、安全、LLM/SAP 配置文档] --> O1[Phase 1<br/>本地 Docker/Mock 配置]
    O1 --> O4[Phase 4<br/>DEV/Sandbox secret reference]
    O4 --> O5[Phase 5<br/>CI/CD、Docker build、观测、回滚]
    O5 --> O6[Phase 6<br/>生产准备评审材料]
  end

  subgraph QA[测试 / 验收]
    Q0[Phase 0<br/>测试规范、release checklist] --> Q1[Phase 1<br/>API smoke]
    Q1 --> Q2[Phase 2<br/>Agent/Tool mock tests]
    Q2 --> Q3[Phase 3<br/>前端浏览器 QA]
    Q3 --> Q4[Phase 4<br/>SAP DEV/Sandbox smoke]
    Q4 --> Q5[Phase 5<br/>Agent eval、CI gate、试点验收]
  end
```

## Phase Completion Standards

### Phase 0: PRD / Architecture / Prototype Baseline

Status: Done.

Completed baseline:

- internal AI pilot brief
- Platform PRD
- ProcureFlow PRD
- roadmap
- architecture and process contract
- ProcureFlow state machine
- frontend design system and prototypes
- interactive HTML demo
- launch video
- SAP SOAP/RFC reference
- platform system configuration for SAP and internal LLM providers
- Docker Compose baseline
- delivery, testing, security, and operations docs

### Phase 1: Platform Mock API

Status: Done.

Goal: make the platform API contract real enough for frontend and Agent work.

Deliverables:

- `/agent-processes` create/list/get/confirm
- `agentKey = "procure-flow"` registration
- Agent Registry and Process Service behavior
- SAP system and internal LLM provider mock config reads
- process state and audit events
- mock process responses for frontend integration

Exit criteria:

- API smoke test can create, query, and confirm a ProcureFlow process.
- Frontend can consume stable contracts.
- Mock mode does not require SAP connectivity.

Current evidence:

- `/agent-processes` supports create, list, get, confirm, and advance.
- Process responses include mock SAP system summary, internal LLM provider summary, and structured audit events.
- Unknown `agentKey` and missing process behavior are covered by tests.

### Phase 2: ProcureFlow Mock Flow

Status: Done.

Goal: run full ProcureFlow without real SAP writes.

Deliverables:

- PR and PO low-risk mock path
- GR, IV, and Payment proposal human confirmation path
- normalized mock SAP `RETURN`
- SAP document number simulation from Tool output only
- state transitions for `Collecting -> Checking -> WaitingUser -> Running -> Done/Error`

Exit criteria:

- Complete mock flow reaches Payment proposal/status.
- Error, warning, and authorization mock cases are reproducible.
- Payment is never described as real payment execution.

Current evidence:

- PR and PO can complete through low-risk mock execution.
- GR, IV, and PAYMENT enter `WaitingUser` and require confirmation.
- Confirmed GR creates mock material document `5000012345`.
- Confirmed IV creates mock invoice verification result `5105600010`.
- Confirmed PAYMENT creates mock proposal/status result `PAY-PROP-2026-0001` and does not represent a real payment run.
- The full chain is covered by API-level tests.

### Phase 3: Web Portal Implementation

Status: In Progress.

Goal: turn the prototype into real Next.js pages.

Deliverables:

- platform workbench
- Agent catalog
- unified process list
- ProcureFlow workbench
- human confirmation page
- SAP result page
- admin SAP system config pages
- admin internal LLM provider config pages
- admin platform capabilities governance page at `/admin/platform-capabilities`
- Agent Registry, Skill Registry, Memory Policy, MCP Adapter, and Business Tool boundary visibility

Current evidence:

- Next.js platform workbench exists at `/`.
- Unified process list exists at `/processes`.
- ProcureFlow detail, confirmation, and SAP result pages exist under `/processes/:id`, `/processes/:id/confirm`, and `/sap-results/:id`.
- Admin-safe configuration summary exists at `/admin`.
- Frontend consumes `/agent-processes`, `/agent-processes/:id/advance`, `/agent-processes/:id/confirm`, `GET /platform-config`, and `POST /platform-config/test-connections`.
- Browser QA has checked desktop and mobile layouts for workbench and admin configuration pages.
- Browser QA has completed the full ProcureFlow frontend mock path: create process, advance PR/PO, confirm GR, confirm IV, confirm Payment proposal/status, and verify no direct payment execution wording.
- Web unit tests cover local demo process advancement from GR to IV to Payment proposal/status.
- API services now persist process snapshots through a platform `AgentProcessStore` boundary with both in-memory and Prisma/PostgreSQL implementations.
- Docker Compose can run the API with `AGENT_PROCESS_STORE=prisma` and initialize the snapshot schema through Prisma.
- Memory Manager, Skill Registry, and MCP Adapter have lightweight platform code skeletons and architecture documents.

Remaining Phase 3 frontend work:

- Add `/admin/platform-capabilities` as a read-only governance view for Agent Registry, Skill Registry, Memory Policy, MCP Adapter, and Business Tool boundaries.
- Show ProcureFlow skills and allowed business tools without exposing raw BAPI/RFC names.
- Show MCP as planned/disabled/safe exposure status, not as an arbitrary interface execution console.
- Show Memory visibility policy, including `llm_allowed`, `redacted_required`, and `audit_only`.

Exit criteria:

- Pages use backend contracts rather than static-only demo data.
- Desktop and mobile layouts pass browser QA.
- Business users do not see raw SAP or LLM secrets.
- Platform administrators can see where Memory, Skill Registry, MCP Adapter, Agent Registry, and Business Tool Registry are managed in the Web portal.
- Refresh recovery is supported through the API process store; durable cross-process recovery requires running with `AGENT_PROCESS_STORE=prisma`.

### Phase 4: SAP DEV/Sandbox Integration

Goal: validate real SAP integration only in non-production systems.

Deliverables:

- DEV/Sandbox SAP endpoint and client configuration
- SAP credential reference
- `/sap/bc/soap/rfc` health check
- BAPI/RFC mapping validation
- SAP `RETURN` normalization
- commit behavior verification for write Tools

Exit criteria:

- Approved DEV/Sandbox smoke tests pass.
- SAP Basis has reviewed endpoint, client, auth, and whitelist.
- Production writes remain disabled.

### Phase 5: Governance / CI/CD / Deployment

Goal: make the platform safe enough for controlled internal pilot.

Deliverables:

- Agent eval suite
- CI/CD gates
- Docker build validation
- observability dashboards
- audit event review
- incident response
- rollback and compensation flow
- secrets and LLM data policy review

Exit criteria:

- Release checklist passes.
- Known risk register is reviewed.
- Production use remains blocked unless separately approved.

### Phase 6: Pilot Review / Multi-Agent Expansion

Goal: decide whether to expand beyond ProcureFlow.

Deliverables:

- pilot value review
- issue and risk review
- usability feedback
- SAP integration evidence review
- next Agent candidate ranking

Exit criteria:

- A go/no-go decision is made for the next pilot scope.
- New Agent candidates have PRD and Tool boundary drafts before development starts.

## Update Rules After Each Phase

After every phase is completed:

- Update this document's status table and current status summary.
- Update `docs/product/roadmap.md`.
- Update `docs/delivery/development-plan.md`.
- Update `docs/testing/release-checklist.md`.

When frontend scope changes:

- Update `docs/frontend/component-spec.md`.
- Update prototype README files or screenshots when the visual reference changes.

When SAP scope changes:

- Update `docs/integration/sap-landscape.md`.
- Update `docs/sap/business-tools.md`.
- Update `docs/sap/integration-runbook.md`.

When security or configuration scope changes:

- Update `docs/platform/sap-system-configuration.md`.
- Update `docs/security/secrets-management.md`.
- Update `docs/security/llm-data-policy.md`.

When deployment scope changes:

- Update `docs/devops/docker-deployment.md`.
- Update `docs/devops/deployment.md`.
- Update `docs/devops/cicd.md`.

## Recommended Development Order

1. Freeze PRD, prototype, architecture, and risk boundaries.
2. Build backend platform contract and Mock API first.
3. Build frontend pages against stable API contracts.
4. Complete ProcureFlow Agent, Tool, and state-machine business loop.
5. Integrate SAP DEV/Sandbox after mock flow is stable.
6. Harden governance, CI/CD, Docker deployment, security, audit, and observability.
7. Review pilot results before expanding to new SAP Agents.

This order keeps frontend polished without becoming disconnected from production needs, and keeps backend implementation grounded in product experience.
