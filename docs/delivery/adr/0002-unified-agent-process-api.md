# ADR 0002: Unified Agent Process API

## Status

Accepted.

## Context

ProcureFlow originally used a domain-specific process entry. Future SAP agents would multiply routes if each one added its own primary process API. That would fragment frontend navigation, audit, confirmation, persistence, and CI smoke tests.

## Decision

Use `/agent-processes` as the target primary process API. The request identifies the business agent through `agentKey`.

Target API shape:

```text
POST /agent-processes
GET /agent-processes/:id
POST /agent-processes/:id/confirm
```

ProcureFlow may keep `/procure-flow-processes` as a convenience or compatibility route during v1, but future agents should not add independent primary process routes.

## Consequences

- The Web portal can show one unified process list.
- Human confirmation and audit records can be shared.
- API smoke tests can run against one platform contract.
- Agent-specific data must be nested or typed under the generic process contract.

