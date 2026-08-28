# SAP Agent Platform

SAP Agent Platform is a mock-first enterprise AI platform prototype for building controlled SAP business agents. The first business application is **SAP ProcureFlow Agent**, covering the procurement-to-payment flow:

```text
PR -> PO -> GR -> IV -> Payment proposal/status
```

This repository is an internal AI pilot scaffold. It is designed for local, DEV, and Sandbox validation first. It is **not** a production SAP payment automation system.

## Platform Preview

The screenshots below are prototype and design-reference assets. They show the intended product direction and current working experience, not a production SAP deployment.

![SAP Agent Platform Workbench](docs/frontend/prototypes/sap-agent-platform/00-platform-workbench.png)

| Agent Catalog | Unified Process List |
| --- | --- |
| ![Agent Catalog](docs/frontend/prototypes/sap-agent-platform/01-agent-catalog.png) | ![Unified Process List](docs/frontend/prototypes/sap-agent-platform/02-unified-process-list.png) |

| ProcureFlow App Detail | ProcureFlow Workbench |
| --- | --- |
| ![ProcureFlow App Detail](docs/frontend/prototypes/sap-agent-platform/03-procure-flow-app-detail.png) | ![ProcureFlow Workbench](docs/frontend/prototypes/procure-flow/00-workbench-overview.png) |

| PR Creation | Goods Receipt |
| --- | --- |
| ![Purchase Requisition Creation](docs/frontend/prototypes/procure-flow/01-pr-create.png) | ![Goods Receipt Confirmation](docs/frontend/prototypes/procure-flow/03-gr-confirmation.png) |

| Invoice Verification | Payment Proposal / Status |
| --- | --- |
| ![Invoice Verification](docs/frontend/prototypes/procure-flow/04-invoice-verification.png) | ![Payment Proposal and Status](docs/frontend/prototypes/procure-flow/05-payment-proposal-status.png) |

![Mobile Human Checkpoint](docs/frontend/prototypes/procure-flow/06-mobile-human-checkpoint.png)

## What This Project Builds

- One AI Web Portal for SAP business agents.
- One backend Agent Platform runtime with a unified `/agent-processes` API.
- SAP ProcureFlow Agent as the first business app.
- A five-state workflow model: `Collecting -> Checking -> WaitingUser -> Running -> Done/Error`.
- Human checkpoints for high-impact actions such as GR, IV, and Payment proposal.
- SAP Business Tools that hide raw BAPI/RFC details from the Agent and frontend.
- A SOAP/RFC client boundary for `/sap/bc/soap/rfc`.
- Platform-level SAP system and LLM provider configuration using secret references.
- Memory, Skill Registry, and MCP Adapter skeletons for future platform expansion.

## Current Progress

```text
Phase 0: PRD / architecture / prototype baseline -> Done
Phase 1: Platform Mock API -> Done
Phase 2: ProcureFlow Mock Flow -> Done
Phase 3: Web Portal Implementation -> Done
Phase 4: SAP DEV/Sandbox Integration -> Active
Phase 5: Governance / CI/CD / Deployment -> Planned
```

The current implementation has completed the mock-first Web portal and role-gated admin experience. Phase 4 focuses on DEV/Sandbox SAP BAPI/RFC validation through Business Tools. Payment remains proposal/status only and does not perform real payment execution.

## Tech Stack

- Frontend: Next.js, React, TypeScript, Tailwind-style CSS, componentized app router pages.
- Backend: NestJS, TypeScript.
- Agent runtime direction: LangGraph JS, LangChain JS-compatible patterns.
- Schema and contracts: Zod and shared TypeScript packages.
- Persistence direction: PostgreSQL + Prisma.
- Queue direction: Redis + BullMQ.
- SAP integration: custom `sap-rfc.client.ts` wrapping `/sap/bc/soap/rfc`.
- Deployment baseline: Docker Compose for local, DEV, and Sandbox validation.

## Repository Layout

```text
apps/
  web/        Next.js AI Web Portal
  api/        NestJS API, Agent Platform, ProcureFlow, SAP tools
packages/
  shared/     shared schemas, types, constants
docs/
  product/    PRD, roadmap, internal AI pilot brief
  architecture/
  platform/   Agent runtime, memory, skill registry, MCP, process contract
  frontend/   design system, routes, prototypes, video sources
  sap/         Business Tools and SOAP/RFC reference
  delivery/   development plan, swimlane, definition of done
```

## Quick Start

Install dependencies:

```bash
npm install
```

Start the API:

```bash
npm run dev:api
```

Start the Web portal:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
http://localhost:3000/agents/procure-flow
http://localhost:3000/admin
```

Run checks:

```bash
npm test
npm run typecheck
npm run build
```

## Docker Baseline

The repository includes Dockerfiles and Compose files for local and DEV/Sandbox-style validation:

```bash
cp .env.example .env
docker compose up --build
```

The default configuration is safe-by-default:

```text
SAP_USE_MOCK_TOOLS=true
SAP_WRITE_ENABLED=false
SAP_PAYMENT_EXECUTION_ENABLED=false
HUMAN_CONFIRMATION_REQUIRED=true
```

## Safety Boundaries

- Do not commit real SAP IPs, users, passwords, certificates, tokens, or LLM API keys.
- SAP and LLM credentials are represented as secret references such as `credentialRef` and `apiKeyRef`.
- Frontend pages must not expose raw SAP XML, raw BAPI/RFC selectors, passwords, tokens, or Authorization headers.
- Agents do not call BAPI/RFC functions directly.
- Business Tools are named by business action and hide SAP transport details.
- Write BAPIs must commit only inside the Tool/client boundary after SAP success.
- Payment is proposal/status only until a separate design and security review approves otherwise.

## Documentation

Start here:

- [Documentation Index](docs/README.md)
- [Agent Developer Guide](AGENTS.md)
- [Internal AI Pilot Brief](docs/product/internal-ai-pilot-brief.md)
- [Platform PRD](docs/product/platform-prd.md)
- [ProcureFlow PRD](docs/product/procure-flow-prd.md)
- [Architecture Overview](docs/architecture/overview.md)
- [Development Plan](docs/delivery/development-plan.md)
- [Project Progress Swimlane](docs/delivery/project-progress-swimlane.md)
- [Frontend Routes and Navigation](docs/frontend/routes-and-navigation.md)
- [SAP SOAP/RFC API Reference](docs/sap/soap-rfc-api-ref.md)

## Continue Development From GitHub

This repository is intended to be a stable handoff point between tools. You can continue with Claude Code, Codex, or another coding agent by cloning this repo and reading:

```text
README.md
AGENTS.md
docs/README.md
docs/delivery/project-progress-swimlane.md
```

Then run:

```bash
npm install
npm test
```

Once Codex/GPT quota is available again, clone the same GitHub repository and continue from the latest pushed state.
