# SAP Agent Platform Developer Guide

This repository is a first-version scaffold for a SAP Agent Platform. SAP ProcureFlow Agent is the first business application on the platform. It is not a production SAP payment automation system yet.

## Project Goal

Build an AI Web Portal and backend platform that can host fixed, high-automation SAP business agents. The first application is ProcureFlow:

```text
PR -> PO -> GR -> IV -> Payment proposal/status
```

The first version focuses on DEV/Sandbox validation for:

- natural-language intake
- structured ProcureFlow process state
- shared Agent process/runtime conventions
- controlled human checkpoints
- SAP Business Tools
- `/sap/bc/soap/rfc` integration

## Architecture Boundary

The intended stack is:

```text
apps/web        Next.js AI Web Portal
apps/api        NestJS API + Agent Platform + ProcureFlow Agent + SAP Tools
packages/shared Shared schemas, types, constants
```

The core runtime boundary is:

```text
Web Portal
-> Backend API
-> Agent Platform process runtime
-> Memory Manager / Skill Registry
-> selected business Agent / LangGraph
-> 5-state state machine
-> SAP Business Tool Registry
-> optional MCP Adapter only for approved platform capabilities
-> sap-rfc.client.ts
-> /sap/bc/soap/rfc
-> SAP BAPI/RFC
```

## Non-Negotiable Constraints

- The frontend must only call the Backend API.
- The frontend must not call Agent internals, SAP Tools, or SAP directly.
- New SAP agents must be registered through platform Agent definitions.
- Future SAP agents should use `/agent-processes` with `agentKey`, not new primary process routes.
- Memory permissions and redaction must not be bypassed by frontend code, prompts, Business Tools, or MCP adapters.
- Memory is context only. It must not approve actions, grant SAP permission, decide payment execution, or decide commit behavior.
- Skills organize Agent prompts, schemas, examples, evals, and allowed Tool lists. Skills must not execute SAP writes.
- MCP must only expose approved Business Tools or safe platform query summaries.
- MCP must not expose raw BAPI/RFC selectors, `/sap/bc/soap/rfc` invocation controls, raw credentials, API keys, tokens, or authorization headers.
- The Agent must not call raw BAPI/RFC functions directly.
- The Agent must not build SOAP/XML.
- SOAP/XML, SAP `RETURN` parsing, and transaction commit handling must stay inside `sap-rfc.client.ts`.
- Business Tools must be named by business action, not BAPI name.
- Write BAPIs that require persistence must call `BAPI_TRANSACTION_COMMIT` inside the Tool/client layer after SAP success.
- GR, IV, and Payment are high-risk by default and should enter human confirmation unless a later approved policy says otherwise.
- Payment first version is payment proposal and payment status only. Do not implement direct payment execution without a new design review.
- Do not add OA/BPM workflow engine assumptions. Current direction is single-user automation with lightweight human checkpoints.
- Do not describe this scaffold as production-ready SAP integration.

## Current ProcureFlow States

Each ProcureFlow stage uses this shared 5-state model:

```text
Collecting -> Checking -> WaitingUser -> Running -> Done/Error
```

The stages are:

```text
PR, PO, GR, IV, PAYMENT
```

## First-Version Business Tools

The initial SAP Business Tool names are:

```text
create_purchase_requisition
create_purchase_order
simulate_goods_receipt
post_goods_receipt
verify_invoice
create_payment_proposal
query_payment_status
```

Treat these as Agent-facing business capabilities. BAPI/RFC names are implementation mappings and should not leak into Agent prompts or frontend controls.

## Frontend Style Rules

The frontend uses a Claude-inspired warm enterprise workspace style:

- warm cream canvas
- coral primary actions
- dark execution console surfaces
- serif display headings
- humanist sans body/UI text
- restrained 8-12px radius
- dense but readable business panels

The UI is an Agent workbench, not:

- a marketing landing page
- a generic admin template
- a SAP GUI replacement
- a universal TCode launcher

## Documentation Map

- `docs/README.md`: documentation index and reading guide.
- `docs/product/platform-prd.md`: SAP Agent Platform product requirements and MVP scope.
- `docs/product/procure-flow-prd.md`: ProcureFlow product requirements and acceptance criteria.
- `docs/product/roadmap.md`: product and engineering roadmap.
- `docs/delivery/development-plan.md`: Sprint sequence and implementation entry plan.
- `docs/delivery/definition-of-done.md`: completion standard for features and releases.
- `docs/delivery/adr/README.md`: architecture decision record index.
- `docs/architecture/overview.md`: system architecture and module boundaries.
- `docs/architecture/data-model.md`: target persistence model and entity responsibilities.
- `docs/architecture/persistence.md`: persistence and idempotency strategy.
- `docs/platform/agent-runtime.md`: shared Agent definition and runtime boundary.
- `docs/platform/process-contract.md`: unified process API and platform process contract.
- `docs/platform/tool-registry.md`: shared Business Tool registry contract.
- `docs/platform/memory-management.md`: process, conversation, preference, domain, and audit memory rules.
- `docs/platform/skill-registry.md`: reusable Agent skill package boundaries.
- `docs/platform/mcp-adapter.md`: MCP client/server adapter safety boundary.
- `docs/platform/sap-system-configuration.md`: SAP system and internal LLM provider configuration rules.
- `docs/platform/human-checkpoints.md`: shared human confirmation model.
- `docs/platform/audit-events.md`: platform audit event categories.
- `docs/agents/procure-flow.md`: ProcureFlow as the first SAP business Agent.
- `docs/agent/behavior.md`: Agent behavior, follow-up, explanation, and human checkpoint rules.
- `docs/agent/procure-flow-state-machine.md`: ProcureFlow stages and state transitions.
- `docs/agent/prompting.md`: LLM prompt responsibilities and forbidden decisions.
- `docs/agent/evaluation.md`: Agent eval categories and minimum ProcureFlow cases.
- `docs/agent/failure-modes.md`: expected handling of ambiguity, SAP errors, retries, and duplicate submissions.
- `docs/agent/tool-contract.md`: Business Tool check/execute, idempotency, retry, and error contract.
- `docs/sap/business-tools.md`: Tool contract, risk policy, BAPI mapping principles.
- `docs/sap/soap-rfc-api-ref.md`: `/sap/bc/soap/rfc` article summary and API reference only.
- `docs/sap/integration-runbook.md`: SAP DEV/Sandbox setup and validation checklist.
- `docs/integration/sap-landscape.md`: SAP system landscape and version-specific validation template.
- `docs/integration/sap-mock-strategy.md`: Mock SAP success, warning, error, timeout, and commit simulation rules.
- `docs/integration/master-data.md`: SAP master-data dependencies for repeatable tests.
- `docs/frontend/design-system.md`: portal visual and interaction rules.
- `docs/frontend/component-spec.md`: frontend component responsibilities.
- `docs/frontend/routes-and-navigation.md`: platform route and navigation model.
- `docs/frontend/accessibility.md`: accessibility and mobile safety rules.
- `docs/security/permissions-and-audit.md`: identity, confirmation, and audit constraints.
- `docs/security/audit-and-compliance.md`: target audit evidence and compliance guardrails.
- `docs/security/secrets-management.md`: secret storage, logging, rotation, and incident rules.
- `docs/security/data-classification.md`: business, technical, and AI interaction data classes.
- `docs/security/llm-data-policy.md`: LLM data input/output, retention, and forbidden decision rules.
- `docs/devops/cicd.md`: target CI/CD checks and merge gates.
- `docs/devops/environments.md`: local, dev, sandbox, staging, and prod environment boundaries.
- `docs/devops/deployment.md`: deployment target model.
- `docs/devops/rollback.md`: rollback and SAP compensation strategy.
- `docs/testing/testing-and-verification.md`: test and QA expectations.
- `docs/testing/release-checklist.md`: pre-release validation checklist.
- `docs/operations/operations-runbook.md`: runtime, configuration, logging, and recovery notes.
- `docs/operations/observability.md`: logs, metrics, traces, dashboards, and alerts.
- `docs/operations/incident-response.md`: SAP, Agent, confirmation, and secret incident response.
- `docs/operations/support-playbook.md`: process support and escalation flow.

## Required Reading Before Implementation

Before implementing platform or Agent code, read:

1. `docs/product/platform-prd.md`
2. `docs/product/procure-flow-prd.md`
3. `docs/delivery/development-plan.md`
4. `docs/delivery/definition-of-done.md`
5. `docs/architecture/overview.md`
6. `docs/platform/process-contract.md`
7. `docs/platform/memory-management.md`
8. `docs/platform/skill-registry.md`
9. `docs/platform/mcp-adapter.md`
10. `docs/agent/prompting.md`
11. `docs/agent/evaluation.md`
12. `docs/security/llm-data-policy.md`
13. `docs/devops/environments.md`

## Verification Commands

Run these before claiming work is complete:

```bash
npm test
npm run typecheck
npm run build
```

For frontend interaction checks, run:

```bash
npm run dev:api
npm run dev
```

Then verify:

- `http://localhost:3000`
- `http://localhost:3000/processes`
- `http://localhost:3000/processes/PF-DEMO-20260604/confirm`
- `http://localhost:3000/sap-results/5000012345`

## Development Guidance

- Keep changes small and scoped.
- Prefer shared schemas in `packages/shared` when API and Web both need the same type.
- Keep deterministic business rules outside LLM prompts.
- Use LLM behavior for understanding, explanation, and user-facing language.
- Use code rules for permissions, required fields, confirmation policy, SAP commit behavior, and state transitions.
- When adding a new SAP action, add it as a Business Tool first, then map it to BAPI/RFC internally.
