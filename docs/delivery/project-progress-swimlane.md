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
Phase 3: Web Portal Implementation -> Done
Phase 4: SAP DEV/Sandbox Integration -> Active
Next recommended work: connect DEV/Sandbox endpoint credentials, run first read-only Tool smoke, then validate approved write Tools one by one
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
| Phase 3: Web Portal Implementation | Done | Turn prototype into real Next.js pages | Platform workbench, Agent catalog, process list, ProcureFlow, confirmation, result, admin config, platform capabilities, login, and role access use API contracts |
| Phase 4: SAP DEV/Sandbox Integration | Active | Validate non-production SAP connectivity | `/sap/bc/soap/rfc`, BAPI/RFC mapping, RETURN parsing, and COMMIT behavior have smoke evidence |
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

Status: Done.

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
- Mock login exists at `/login` with administrator and ordinary user roles.
- Ordinary users can use business workbench/process/result pages but cannot access `/admin` or `/admin/platform-capabilities`.
- Backend platform configuration and platform capability APIs require an administrator role header.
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
- Platform Capabilities API and Web page exist at `/platform-capabilities` and `/admin/platform-capabilities`.
- Browser QA verifies login redirect, ordinary-user admin denial, administrator admin access, ProcureFlow access, and no console errors.
- `npm test`, `npm run typecheck`, and `npm run build` pass with the Phase 3 route set, including middleware.

Remaining Phase 3 frontend work:

- None for the current MVP. New frontend changes should be tracked as Phase 4 support work or Phase 5 hardening unless they are defect fixes.

Exit criteria:

- Pages use backend contracts rather than static-only demo data.
- Desktop and mobile layouts pass browser QA.
- Business users do not see raw SAP or LLM secrets.
- Platform administrators can see where Memory, Skill Registry, MCP Adapter, Agent Registry, and Business Tool Registry are managed in the Web portal.
- Refresh recovery is supported through the API process store; durable cross-process recovery requires running with `AGENT_PROCESS_STORE=prisma`.

### Phase 4: SAP DEV/Sandbox Integration

Status: Active.

Goal: validate real SAP integration only in non-production systems.

Deliverables:

- DEV/Sandbox SAP endpoint and client configuration
- SAP credential reference
- `/sap/bc/soap/rfc` health check
- Administrator-only `/sap-tool-io-test` for every Business Tool input/output contract
- Administrator-only `GET /sap-health` status summary with a fixed safe SOAP/RFC ping path
- Administrator-only `GET /sap-write-preflight` summary for write-intent Business Tool readiness
- Administrator-only `POST /sap-write-validation` endpoint for explicitly acknowledged DEV/Sandbox write validation
- Administrator-only `POST /sap-phase4-evidence/import` endpoint for reviewed external DEV/Sandbox validation evidence
- Administrator-only `POST /sap-phase4-evidence/import-batch` endpoint for reviewed multi-Tool evidence batches
- Administrator-only `GET /sap-phase4-handoff-report` endpoint for Phase 4 sign-off review
- BAPI/RFC mapping validation
- SAP `RETURN` normalization
- commit behavior verification for write Tools

Current evidence:

- `GET /sap-health` exists as an administrator-only endpoint.
- `/sap-tool-io-test` exists as an administrator-only mock IO endpoint covering all first-version ProcureFlow SAP Business Tools.
- In mock mode, `/sap-health` reports `status = mock` and does not call SAP.
- In real DEV/Sandbox mode with endpoint and credential bridge ready, `/sap-health` performs one fixed safe ping operation and reports `status = healthy`.
- `/sap-health` does not return raw passwords, API keys, Authorization headers, raw XML, or arbitrary BAPI/RFC selectors.
- `/admin` consumes the SAP health summary in the connection check panel.
- `GET /sap-write-preflight` exists as an administrator-only endpoint and `/admin` shows write-intent Tool readiness without exposing mapped SAP function names.
- `POST /sap-write-validation` exists as an administrator-only controlled execution path for approved write-intent Business Tools after preflight, acknowledgement, non-production, executor, and allowlist checks.
- `POST /sap-phase4-evidence/import` exists as an administrator-only path for reviewed external DEV/Sandbox evidence and writes sanitized `IMPORT-...` records into Phase 4 readiness.
- `POST /sap-phase4-evidence/import-batch` validates a whole reviewed evidence batch before saving, so unsafe or mismatched items reject the batch without partial evidence.
- `/admin` exposes a Phase 4 evidence import form beside readiness so administrators can select a Business Tool, record a reviewed document/proposal number, bulk import remaining readiness gaps, and refresh readiness without exposing BAPI/RFC selectors.
- `/admin` displays the evidence store as `Prisma 已就绪`, `内存模式`, or `Prisma 不可用` using the administrator-only health endpoint, so durable handoff readiness is visible without command-line inspection.
- `GET /sap-phase4-handoff-report` exists as an administrator-only review artifact and `/admin` can show sign-off gates, evidence store persistence, Tool evidence ids, and remaining blockers.
- `npm run phase4:configure:sap-real-ready` configures and activates a DEV/Sandbox target through the backend API, then verifies real executor preflight without accepting plaintext SAP passwords.
- `npm run phase4:status:audit` runs all safe Tool IO checks and summarizes health, read preflight, smoke options, write preflight, readiness, and handoff gates for daily Phase 4 diagnostics.
- `npm run phase4:evidence:template` generates an active system/client evidence worksheet with `templateOnly` safeguards so reviewers cannot accidentally import placeholder evidence.
- `npm run phase4:mapping:audit` generates an internal SAP Basis/developer mapping artifact with function allowlist suggestions, commit checks, simulation checks, and payment-boundary checks.
- `npm run phase4:handoff:pack` generates a complete Phase 4 review package with handoff report, status audit, mapping audit, evidence worksheet, and manifest.
- `npm run phase4:real-smoke:read` executes only approved non-commit real read/simulation Tools after real-ready preflight and healthy SAP ping.
- `npm run phase4:tool-inputs:export` generates safe editable sample input files for every first-version Business Tool under `docs/sap/phase4-tool-inputs/`.
- `npm run phase4:tool-io:samples` verifies every exported sample input against `/sap-tool-io-test` and can write a sanitized JSON/Markdown report for reviewers.
- The current seven exported samples pass the local mock IO contract (`7/7`); PO samples include delivery date and IV samples include PO item, quantity, and unit.
- `npm run phase4:completion:audit` performs a requirement-by-requirement Phase 4 closure audit and stays `not-complete` until real DEV/Sandbox evidence, durable storage, real executor readiness, and handoff gates all pass.
- `GET /sap-evidence-store-health` and `npm run phase4:evidence-store:check` verify that durable evidence storage is actually reachable instead of trusting the configured driver name alone.
- Local Phase 4 persistence has been verified with PostgreSQL 16 and Prisma: a Tool smoke evidence record remained queryable after an API process restart, and normal `npm run dev:api` startup retained `driver = prisma`, `persistent = true`, and `schemaReady = true` through ignored local environment configuration.
- Platform SAP/LLM configuration now has a dedicated `PLATFORM_CONFIG_STORE` boundary. Prisma-backed DEV/Sandbox deployments restore the active system, provider, model, endpoint metadata, and secret references after API restart without storing plaintext credentials.
- `npm run phase4:real-write:validate` executes one explicit write-intent Business Tool only after reviewed input, acknowledgement, non-production checks, allowlist checks, and clean write preflight.
- `sap-rfc.client.ts` parses SAP business `RETURN`, commits only after business success, and does not commit after `E` or `A`.
- `sap-rfc.client.ts` fails closed on HTTP 200 SOAP Faults, missing business response envelopes, and transport failures; these paths never trigger commit or leak endpoint/credential details.
- The internal mapping baseline now includes PO header/item change indicators and delivery schedule, GR posting/document dates plus PO item/movement indicators, and IV PO item/amount/quantity/unit references. SAP Basis must still validate these structures against each S/4HANA 1709/2021 system.
- Real SAP preflight and executor creation reject reserved `example` endpoints and `mock-secret` credential references, so checked-in placeholders cannot be mistaken for DEV/Sandbox readiness.
- Commit `RETURN` errors and commit HTTP/SOAP failures are converted into readable Tool failures that require manual SAP verification before retry.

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
