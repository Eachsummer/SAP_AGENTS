# Persistence Strategy

## Summary

SAP Agent Platform should persist process state, messages, SAP executions, confirmations, and audit events so frontend refresh, retries, and support investigation are reliable.

Current implementation status:

- The API now uses a platform `AgentProcessStore` boundary.
- Phase 3 provides an `InMemoryAgentProcessStore` implementation for Mock-first development and browser QA.
- Phase 3 also provides a `PrismaAgentProcessStore` implementation for PostgreSQL-backed process snapshots.
- The first Prisma model stores full process snapshots. More granular tables for messages, SAP executions, and audit events remain a later hardening step.

## Implementation Boundary

Application services should not own their own `Map` or database client. They should read and write process state through the platform process store:

```text
Controller
-> AgentProcessesService / ProcureFlowService
-> AgentProcessStore
-> InMemoryAgentProcessStore for local mock-first work
-> PrismaAgentProcessStore for Docker/DEV persistence
-> PostgreSQL
```

The Store contract is responsible for:

- saving a process snapshot
- listing processes by `agentKey`
- getting a process by `agentKey + id`
- preserving newest-first list ordering

The Store contract is not responsible for executing Agent logic, SAP Tool logic, confirmation policy, or SAP COMMIT behavior.

## Core Records

### Agent Process

Stores:

- process id
- `agentKey`
- requester
- current stage
- current status
- created and updated timestamps
- process summary
- domain payload reference

### Agent Stage

Stores:

- process id
- stage name
- status
- started and completed timestamps
- risk level
- confirmation requirement
- error summary

### Message

Stores:

- process id
- sender type
- content
- structured extraction reference when relevant
- created timestamp

### SAP Execution

Stores:

- process id
- Tool name
- idempotency key
- SAP function mapping
- execution status
- normalized `RETURN`
- document numbers
- duration
- technical error summary

### Audit Event

Stores immutable evidence for:

- process creation
- user input
- state transition
- readiness check
- confirmation decision
- Tool execution
- SAP result
- operator support action

## Idempotency

Write Tool executions should use stable idempotency keys derived from process id, stage, Tool name, and confirmation id when applicable.

## Retention

Retention policy should separate:

- business audit data
- technical diagnostic data
- raw SAP XML if retained
- LLM input/output logs

Raw XML and LLM logs require stronger controls than normal business summaries.

## Recovery

Persistence should allow:

- frontend refresh restore
- process retry after correctable errors
- support lookup by process id
- SAP document lookup by execution record
- audit reconstruction for a high-risk action
