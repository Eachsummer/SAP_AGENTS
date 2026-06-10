# ADR 0001: Agent Platform First

## Status

Accepted.

## Context

The initial product idea focused on a procurement-to-payment Agent. The project later needs additional SAP topic agents such as Inventory, Sales Order, Finance, and Master Data. A single-domain architecture would make each new Agent duplicate process state, confirmation, audit, Tool lookup, and frontend patterns.

## Decision

Build this repository as SAP Agent Platform, with ProcureFlow as the first business application.

The platform owns:

- process contract
- Agent registration
- Tool Registry
- human checkpoints
- audit event shape
- shared frontend platform concepts

ProcureFlow owns:

- PR, PO, GR, IV, and Payment proposal/status stages
- domain field extraction
- domain readiness checks
- domain Business Tools
- domain-specific UI details

## Consequences

- New agents must register with the platform instead of creating unrelated runtimes.
- Platform documents must distinguish shared runtime rules from ProcureFlow-specific rules.
- ProcureFlow remains the first complete application, but it is not the whole product.

