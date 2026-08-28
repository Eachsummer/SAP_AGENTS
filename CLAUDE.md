# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SAP Agent Platform is a mock-first enterprise AI platform prototype for building controlled SAP business agents. The first business application is **SAP ProcureFlow Agent**, covering the procurement-to-payment flow: PR → PO → GR → IV → Payment proposal/status.

This is an internal AI pilot scaffold for local/DEV/Sandbox validation. **Not** production SAP payment automation.

## Commands

```bash
# Install all workspace dependencies
npm install

# Start development servers (run both in separate terminals)
npm run dev:api          # NestJS API on :4000
npm run dev              # Next.js portal on :3000

# Build (shared must build first)
npm run build

# Run all tests (shared → api → web)
npm test

# Type check all workspaces
npm run typecheck

# Run tests for a specific workspace
npm run test -w @sap-agents/shared
npm run test -w @sap-agents/api
npm run test -w @sap-agents/web

# Run a single test file
npx vitest run apps/api/src/procure-flow/__tests__/procure-flow.state-machine.test.ts
npx vitest run apps/web/app/lib/procure-flow-data.test.ts

# Run vitest in watch mode
npx vitest apps/api/src/procure-flow/__tests__/procure-flow.state-machine.test.ts

# Docker deployment
cp .env.example .env
docker compose up --build

# Prisma schema management (from apps/api)
npm run prisma:push      # Push schema to DB
npm run prisma:generate  # Generate Prisma client
```

## Architecture

### Monorepo Layout (npm workspaces)

```
apps/
  web/        Next.js AI Web Portal (React 19, App Router)
  api/        NestJS API + Agent Platform + ProcureFlow + SAP Tools
packages/
  shared/     Zod schemas, TypeScript types, constants
docs/         PRDs, architecture, platform specs, security, delivery plans
```

### API Architecture

```
apps/web (Next.js Portal)
  → apps/api (NestJS)
    → /agent-processes (unified platform API)
      → Agent Registry → selects ProcureFlow Agent
    → Memory Manager (context retrieval)
    → Skill Registry (prompt/schema/eval packages)
    → Business Tool Registry (agent-facing SAP actions)
      → sap-rfc.client.ts → /sap/bc/soap/rfc → SAP BAPI/RFC
    → MCP Adapter (optional protocol layer, approved capabilities only)
```

### Shared 5-State Model

Every stage in every agent follows: `Collecting → Checking → WaitingUser → Running → Done/Error`

### ProcureFlow Stages

PR → PO → GR → IV → PAYMENT

Each stage transitions through the 5-state model. High-risk stages (GR, IV, Payment) require human confirmation.

### Key Contracts

- **AgentProcess**: Unified process entity with `agentKey`, stages, status, context, audit log
- **AgentDefinition**: Interface for registering business agents with `createInitialProcess` and `advanceProcess`
- **BusinessTool**: Tool contract with `check` (validation) and `execute` (SAP action) methods, plus `riskLevel` and `defaultExecution` policy
- **SapActionResult**: Normalized SAP result with `success`, `documentNumber`, `messages[]`, `businessObjectType`
- **HumanConfirmation**: `pending` / `confirmed` / `rejected` with `requiredReason` and `preview`

## Key Source Files

### Platform Layer ([apps/api/src/platform/](apps/api/src/platform/))
- [agent-processes.controller.ts](apps/api/src/platform/processes/agent-processes.controller.ts) — Unified `/agent-processes` REST API
- [agent-processes.service.ts](apps/api/src/platform/processes/agent-processes.service.ts) — Process lifecycle orchestration
- [agent-process.store.ts](apps/api/src/platform/processes/agent-process.store.ts) — Store interface (in-memory or Prisma)
- [in-memory-agent-process.store.ts](apps/api/src/platform/processes/in-memory-agent-process.store.ts) — In-memory implementation for dev
- [prisma-agent-process.store.ts](apps/api/src/platform/processes/prisma-agent-process.store.ts) — PostgreSQL via Prisma
- [agent-registry.ts](apps/api/src/platform/agent-runtime/agent-registry.ts) — Register and resolve business agents
- [business-tool-registry.ts](apps/api/src/platform/tools/business-tool-registry.ts) — Register and resolve SAP Business Tools
- [memory-manager.ts](apps/api/src/platform/memory/memory-manager.ts) — Context memory retrieval skeleton
- [skill-registry.ts](apps/api/src/platform/skills/skill-registry.ts) — Agent skill package skeleton
- [mcp-adapter.ts](apps/api/src/platform/mcp/mcp-adapter.ts) — MCP protocol adapter skeleton
- [human-confirmation.policy.ts](apps/api/src/platform/human-confirmation/human-confirmation.policy.ts) — Confirmation requirement policy
- [audit-event.ts](apps/api/src/platform/audit/audit-event.ts) — Audit event types
- [platform-config.service.ts](apps/api/src/platform/config/platform-config.service.ts) — SAP system + LLM provider config

### ProcureFlow Agent ([apps/api/src/procure-flow/](apps/api/src/procure-flow/))
- [procure-flow.agent.ts](apps/api/src/procure-flow/procure-flow.agent.ts) — AgentDefinition implementation
- [procure-flow.state-machine.ts](apps/api/src/procure-flow/procure-flow.state-machine.ts) — Deterministic stage transitions
- [procure-flow.definition.ts](apps/api/src/procure-flow/procure-flow.definition.ts) — ProcureFlow process creation and advancement
- [procure-flow.service.ts](apps/api/src/procure-flow/procure-flow.service.ts) — Business logic (field extraction, validation, confirmation, SAP calls)
- [procure-flow.controller.ts](apps/api/src/procure-flow/procure-flow.controller.ts) — ProcureFlow-specific routes
- [procure-flow.graph.ts](apps/api/src/procure-flow/procure-flow.graph.ts) — LangGraph adapter

### SAP Integration ([apps/api/src/sap/](apps/api/src/sap/))
- [sap-tools.registry.ts](apps/api/src/sap/sap-tools.registry.ts) — All SAP Business Tools (mock implementations)
- [sap-rfc.client.ts](apps/api/src/sap/sap-rfc.client.ts) — SOAP/RFC client boundary for `/sap/bc/soap/rfc`

### Shared ([packages/shared/src/](packages/shared/src/))
- [index.ts](packages/shared/src/index.ts) — All Zod schemas, TypeScript types, constants

### Web Portal ([apps/web/app/](apps/web/app/))
- [page.tsx](apps/web/app/page.tsx) — Portal home
- [processes/page.tsx](apps/web/app/processes/page.tsx) — Process list
- [processes/[id]/page.tsx](apps/web/app/processes/%5Bid%5D/page.tsx) — Process detail
- [processes/[id]/confirm/page.tsx](apps/web/app/processes/%5Bid%5D/confirm/page.tsx) — Human confirmation UI
- [agents/procure-flow/page.tsx](apps/web/app/agents/procure-flow/page.tsx) — ProcureFlow-specific agent page
- [admin/page.tsx](apps/web/app/admin/page.tsx) — Platform admin/config
- [components/platform-shell.tsx](apps/web/app/components/platform-shell.tsx) — Shared shell/layout
- [components/procure-flow-widgets.tsx](apps/web/app/components/procure-flow-widgets.tsx) — ProcureFlow UI components
- [lib/procure-flow-data.ts](apps/web/app/lib/procure-flow-data.ts) — API client for ProcureFlow

## Design Principles

- **Mock-first**: All SAP tools return mock data by default (`SAP_USE_MOCK_TOOLS=true`). Real SAP integration is gated behind env vars.
- **Safe defaults**: `SAP_WRITE_ENABLED=false`, `SAP_PAYMENT_EXECUTION_ENABLED=false`, `HUMAN_CONFIRMATION_REQUIRED=true`
- **Frontend → API only**: Web must never call SAP tools or endpoints directly.
- **Business Tools are the Agent boundary**: Agents use named business actions (e.g., `create_purchase_requisition`), not raw BAPI/RFC.
- **SOAP/XML is isolated**: Raw SAP transport details stay inside `sap-rfc.client.ts`.
- **Deterministic rules in code, not prompts**: Permissions, required fields, confirmation policy, SAP commit behavior, and state transitions are code rules.
- **No OA/BPM workflow engine**: Process control uses lightweight state machines and explicit human checkpoints.

## Testing

- **Vitest** across all workspaces
- Tests live in `__tests__/` directories adjacent to source files
- Platform tests mock the process store
- SAP tool tests use mock SAP results
- Before completing work: `npm test && npm run typecheck && npm run build`