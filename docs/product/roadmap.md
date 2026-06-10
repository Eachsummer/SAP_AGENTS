# Product Roadmap

## Summary

This roadmap describes the intended evolution from design prototype to a reusable SAP Agent Platform with ProcureFlow as the first business agent.

## Phase 0: Architecture And Prototype Baseline

Status: complete.

- Documentation map and platform architecture are established.
- ProcureFlow product name and workflow are defined.
- UI images, interactive HTML prototype, and launch video exist as design references.
- SAP SOAP/RFC reference is captured under `docs/sap/`.

## Phase 1: Mock-First Platform MVP

Status: partially complete. Platform Mock API and ProcureFlow mock flow are complete; Web portal implementation and persistence are next.

Goal: make the product flow runnable without real SAP writes.

- Implement unified `/agent-processes`.
- Register `procure-flow` as the first `agentKey`.
- Support `POST /agent-processes/:id/advance` for stage-to-stage mock progression.
- Persist process state, messages, confirmations, Tool runs, and audit events.
- Build Web portal pages from the prototype.
- Implement mock SAP Business Tools for PR, PO, GR, IV, and Payment proposal/status.

Current mock evidence:

- PR and PO low-risk mock execution works.
- GR, IV, and Payment proposal/status require human confirmation.
- Payment remains proposal/status only and does not execute real payment.

## Phase 2: DEV/Sandbox SAP Integration

Goal: validate controlled SAP integration against non-production systems.

- Connect `/sap/bc/soap/rfc` through `sap-rfc.client.ts`.
- Validate BAPI/RFC mappings for S/4HANA 1709 and 2021.
- Normalize SAP `RETURN` messages.
- Enforce write commit behavior inside Tool/client layer.
- Produce SAP DEV/Sandbox smoke evidence.

## Phase 3: Governance Hardening

Goal: make the platform suitable for controlled pilot usage.

- Finalize identity mapping and SAP authorization strategy.
- Add Agent eval suites.
- Add CI/CD gates and release checklist enforcement.
- Add observability dashboards and incident response flow.
- Add data classification and LLM data policy controls.

## Phase 4: Multi-Agent Expansion

Goal: add new SAP business agents through the platform contract.

Candidate agents:

- Inventory Agent
- Sales Order Agent
- Finance Agent
- Master Data Agent

New agents must use Agent definitions, shared Tool Registry, shared human checkpoints, shared audit events, and `/agent-processes`.

## Phase 5: Production Readiness Review

Goal: decide whether controlled production use is allowed.

Required before production:

- approved security review
- approved SAP Basis review
- production SAP endpoint and credential policy
- rollback and compensation playbooks
- audit retention policy
- explicit payment boundary review
- sign-off from process owner and IT owner
