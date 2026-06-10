# Development Plan

## Summary

This document defines the recommended build order for turning the current SAP Agent Platform scaffold into a runnable Mock-first product and then a DEV/Sandbox SAP integration.

Use [Project Progress Swimlane](project-progress-swimlane.md) as the overall phase and workstream view. Phase 0, Phase 1, and Phase 2 are treated as `Done`; Sprint 3 / Phase 3: Web Portal Implementation is now in progress.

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

Status: In Progress.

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
- Admin-safe platform configuration center for SAP DEV 300, TEST 600, PROD 800 active switching, plus OpenAI-compatible and Anthropic-compatible LLM Provider/model selection.
- Platform Capabilities Admin at `/admin/platform-capabilities` for Agent Registry, Skill Registry, Memory Policy, MCP Adapter, and Business Tool boundary visibility.
- Memory / Skill Registry / MCP Adapter governance is part of Phase 3 frontend scope; these platform capabilities should not remain documentation-only once the Web portal is presented as an admin-facing platform.
- Connection summary check using `GET /platform-config` and `POST /platform-config/test-connections`.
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
- Admin platform capabilities page shows ProcureFlow skills, allowed business tools, MCP exposed tool summaries, Memory visibility policy, and Business Tool boundary status.
- Admin platform capabilities page does not expose raw BAPI/RFC selectors, prompt bodies, SAP passwords, LLM API keys, tokens, Authorization headers, or raw SAP XML.
- Refresh restores process state through local demo storage or the API store. Durable Docker/DEV restore uses `AGENT_PROCESS_STORE=prisma`.
- Confirmation and result pages are reachable by route.
- Payment wording remains proposal/status only and does not imply direct payment execution.

## Sprint 4: SAP DEV/Sandbox Integration

Goal: validate selected BAPI/RFC calls in non-production SAP.

Deliverables:

- `/sap/bc/soap/rfc` client configuration.
- SAP RETURN normalization.
- Write commit handling after SAP success.
- DEV/Sandbox smoke evidence for approved Tools.

Exit criteria:

- SAP endpoint reachability is verified.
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
