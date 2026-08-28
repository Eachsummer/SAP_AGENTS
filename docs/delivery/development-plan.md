# Development Plan

## Summary

This document defines the recommended build order for turning the current SAP Agent Platform scaffold into a runnable Mock-first product and then a DEV/Sandbox SAP integration.

Use [Project Progress Swimlane](project-progress-swimlane.md) as the overall phase and workstream view. Phase 0, Phase 1, Phase 2, and Phase 3 are treated as `Done`; Sprint 4 / Phase 4: SAP DEV/Sandbox Integration is now the active development phase.

## Sprint 1: Platform Process Runtime

Status: Done.

Goal: make `/agent-processes` the primary process entry.

Deliverables:

- Agent Registry with `procure-flow`.
- Unified process creation, query, and confirmation API.
- In-memory or persisted process store according to current implementation readiness.
- Audit event creation for process creation, state transition, and confirmation.
- Compatibility route for `/procure-flow-processes` if already used by the frontend.

Exit criteria:

- `POST /agent-processes` with `agentKey = "procure-flow"` creates a process.
- `GET /agent-processes/:id` returns current process state.
- `POST /agent-processes/:id/confirm` resumes a waiting process.

## Sprint 2: ProcureFlow Mock Flow

Status: Done.

Goal: run the full PR to Payment proposal/status path without real SAP writes.

Deliverables:

- ProcureFlow stage and status transitions.
- Mock Business Tools for PR, PO, GR, IV, and Payment proposal/status.
- Human confirmation policy for GR, IV, and Payment proposal.
- Normalized mock SAP `RETURN` messages.

Exit criteria:

- PR and PO can complete in low-risk mock paths.
- GR waits for confirmation and then creates a mock material document.
- IV can show three-way matching.
- Payment only shows proposal and status tracking.

Implemented mock sequence:

```text
PR Done
-> advance -> PO Done
-> advance -> GR WaitingUser
-> confirm -> GR Done
-> advance -> IV WaitingUser
-> confirm -> IV Done
-> advance -> PAYMENT WaitingUser
-> confirm -> PAYMENT Done
```

## Sprint 3: Web Portal Implementation

Status: Done.

Goal: turn the HTML prototype into real Next.js pages.

Deliverables:

- Platform workbench.
- Agent catalog.
- Unified process list.
- ProcureFlow workbench at `/agents/procure-flow` with chat, stage bar, draft preview, confirmation, and result panels.
- Platform homepage separated from business Agent execution surfaces.
- ProcureFlow business experience enhancement: first-entry empty state, AI insight panel, stage-specific draft editor, business result card, and collapsed technical details.
- ProcureFlow AI entry enhancement: dark high-contrast chat panel, clear `AI 入口` label, quick actions, first-entry examples, and stronger visual priority.
- Responsive desktop and mobile layouts.
- Mock login with two roles: administrator and ordinary business user.
- Role-based frontend navigation and route protection: ordinary users use ProcureFlow and process/result pages; administrators additionally access system configuration and platform capability governance.
- Backend admin APIs require an administrator role header during the mock-first phase.
- Admin-safe platform configuration center for SAP DEV 300, TEST 600, PROD 800 active switching, plus OpenAI-compatible and Anthropic-compatible LLM Provider/model selection.
- Platform Capabilities Admin at `/admin/platform-capabilities` for Agent Registry, Skill Registry, Memory Policy, MCP Adapter, and Business Tool boundary visibility.
- Memory / Skill Registry / MCP Adapter governance is part of Phase 3 frontend scope; these platform capabilities should not remain documentation-only once the Web portal is presented as an admin-facing platform.
- Connection summary check using `GET /platform-config` and `POST /platform-config/test-connections`.
- Configuration-driven Tool execution bridge: new processes snapshot the active SAP/LLM summaries, and Business Tool execution records the effective system/client/model in mock result metadata.
- Full ProcureFlow mock interaction from process creation to Payment proposal/status.
- Platform `AgentProcessStore` boundary with both in-memory and Prisma/PostgreSQL implementations.

Exit criteria:

- User can start a mock process from the Web portal.
- User can advance and confirm the mock process through PR, PO, GR, IV, and Payment proposal/status from the Web portal.
- Platform homepage does not contain the ProcureFlow AI chat or stage execution controls.
- ProcureFlow workbench explains what AI handled, what the user should adjust, and the next action.
- ProcureFlow left chat panel is visibly the AI intake surface and does not read as an ordinary side card.
- Right panel shows business draft and result cards instead of default JSON or command-line output.
- Admin config never returns or renders plaintext SAP passwords, LLM API keys, tokens, or Authorization headers.
- Ordinary users cannot open `/admin` or `/admin/platform-capabilities`, and cannot call platform configuration/governance APIs without an admin role.
- Admin platform capabilities page shows ProcureFlow skills, allowed business tools, MCP exposed tool summaries, Memory visibility policy, and Business Tool boundary status.
- Admin platform capabilities page does not expose raw BAPI/RFC selectors, prompt bodies, SAP passwords, LLM API keys, tokens, Authorization headers, or raw SAP XML.
- Tool results show whether they ran in mock mode and which SAP system/client and LLM provider/model were effective.
- Refresh restores process state through local demo storage or the API store. Durable Docker/DEV restore uses `AGENT_PROCESS_STORE=prisma`.
- Confirmation and result pages are reachable by route.
- Payment wording remains proposal/status only and does not imply direct payment execution.

## Sprint 4: SAP DEV/Sandbox Integration

Status: Active.

Goal: validate selected BAPI/RFC calls in non-production SAP.

Deliverables:

- `/sap/bc/soap/rfc` client configuration.
- Active SAP configuration must move from mock mode to real DEV/Sandbox mode only through administrator-controlled system configuration.
- `GET /sap-health` must provide an administrator-only SOAP/RFC health summary before Tool smoke starts.
- `POST /platform-config/test-connections` must show `executionMode = real-ready` and `executorReady = true` before any real SAP Tool smoke.
- `npm run phase4:status:audit` must summarize current health, preflight, Tool IO, readiness, and handoff gates without requiring real SAP connectivity.
- `npm run phase4:configure:sap-real-ready` must activate a DEV/Sandbox target and verify real executor readiness without accepting plaintext SAP passwords.
- `npm run phase4:evidence:template` must generate a reviewed evidence worksheet for the active SAP system/client and prevent accidental template import.
- `npm run phase4:evidence-store:check` must prove the configured persistent evidence table is reachable before handoff evidence is accepted.
- `npm run phase4:mapping:audit` must generate an internal SAP Basis/developer mapping review artifact with allowlist suggestions and commit/payment boundary checks.
- `npm run phase4:handoff:pack` must generate the complete Phase 4 review package and support strict `ready-for-review` gating.
- `npm run phase4:real-smoke:read` must run only approved non-commit real read/simulation Tools after SAP read preflight and health are both ready.
- `npm run phase4:tool-inputs:export` must generate safe editable input samples for each first-version Business Tool.
- `npm run phase4:tool-io:samples` must verify every exported sample against the safe mock IO contract.
- The local baseline must keep all seven Tool samples aligned with their checks and mapped payloads; PO delivery date and IV PO item/quantity/unit are required before real validation.
- `npm run phase4:completion:audit` must report `complete` before Phase 4 can be closed.
- `npm run phase4:real-write:validate` must run one explicit write-intent Business Tool only after acknowledgement and `/sap-write-preflight` readiness.
- SAP RETURN normalization.
- SOAP Fault and missing-response fail-closed handling without commit.
- Write commit handling after SAP success.
- DEV/Sandbox smoke evidence for approved Tools.

Exit criteria:

- SAP endpoint reachability is verified.
- `/sap-health` shows `healthy` for the selected DEV/Sandbox system without exposing raw credentials or arbitrary BAPI/RFC selectors.
- Write Tools commit only after business success.
- SAP errors enter `Error` state with readable explanation.

## Sprint 5: Governance And Release Gates

Goal: make the platform ready for controlled pilot review.

Deliverables:

- CI/CD gates.
- Agent eval suite.
- Observability metrics.
- Incident response flow.
- Security and LLM data policy review.

Exit criteria:

- Release checklist passes.
- Known risk register is reviewed.
- Production use remains disabled unless separately approved.
