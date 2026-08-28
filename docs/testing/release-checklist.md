# Release Checklist

## Summary

This checklist is used before promoting SAP Agent Platform or ProcureFlow Agent changes beyond local development.

## Required Checks

```bash
npm test
npm run typecheck
npm run build
```

Also review:

- [CI/CD](../devops/cicd.md)
- [Environments](../devops/environments.md)
- [Rollback And Compensation](../devops/rollback.md)
- [Agent Evaluation](../agent/evaluation.md)
- [SAP Mock Strategy](../integration/sap-mock-strategy.md)

## Functional Checks

- Web portal opens and shows `SAP ProcureFlow Agent`.
- `/procure-flow-processes` creates or returns a process.
- `/agent-processes` creates a process with `agentKey = "procure-flow"`.
- `/agent-processes/:id/advance` moves completed stages to the next ProcureFlow stage.
- `/agent-processes/:id/confirm` resumes GR, IV, and Payment proposal human checkpoints.
- PR and PO low-risk paths follow the expected automation policy.
- GR, IV, and Payment proposal paths require human confirmation by default.
- The full mock path reaches Payment proposal/status without requiring SAP connectivity.
- The Web portal can drive the full mock path from process creation to Payment proposal/status with visible stage and result updates.
- SAP `RETURN` messages are visible as normalized business results.
- Frontend refresh can restore the current process stage and status once persistence is enabled.

## SAP Checks

- DEV/Sandbox endpoint is reachable.
- Write actions commit only after SAP business success.
- Payment proposal does not execute real payment.
- SAP errors enter `Error` state with readable explanation.
- SAP mock success, warning, business error, authorization error, and timeout scenarios have evidence.
- `PHASE4_MAPPING_AUDIT_STRICT=true npm run phase4:mapping:audit` passes for the internal SAP Basis mapping/allowlist review.
- `npm run phase4:status:audit` has been run to verify Tool IO contracts, health/preflight summaries, readiness, and handoff gate blockers before sign-off.
- `npm run phase4:evidence:template` has been used to generate the active system/client evidence worksheet when evidence is collected outside the platform.
- `npm run phase4:tool-inputs:export` has generated reviewed editable input samples for every first-version Business Tool.
- `npm run phase4:tool-io:samples` passes, proving every exported Tool sample runs through the safe mock IO contract.
- `npm run phase4:completion:audit` reports `complete` only after the real DEV/Sandbox health, evidence, persistence, executor, and payment-boundary gates pass.
- Phase 4 reviewed evidence is stored durably, not only in local memory.
- `npm run phase4:evidence-store:check` passes and proves the persistent evidence table is reachable.
- `/admin` shows `Prisma 已就绪` only when `GET /sap-evidence-store-health` confirms the database and evidence schema are reachable.
- Phase 4 reviewed evidence matches the active SAP system key and client shown in the handoff report.
- `npm run phase4:configure:sap-real-ready` or the equivalent `/admin` SAP configuration flow has activated the target DEV/Sandbox SAP system before real Tool smoke.
- `npm run phase4:real-smoke:read` passes after SAP read preflight and `/sap-health` are real-ready.
- `npm run phase4:real-write:validate` has been run for each approved write-intent Business Tool with reviewed input, explicit acknowledgement, and clean `/sap-write-preflight`.
- Phase 4 handoff report shows the active SAP executor is real-ready, not mock mode.
- `PHASE4_COMPLETION_AUDIT_STRICT=true npm run phase4:completion:audit` passes before Phase 4 is marked complete.
- `PHASE4_HANDOFF_PACK_STRICT=true npm run phase4:handoff:pack` passes and produces the final review package.
- `npm run phase4:handoff:smoke` passes against the target API before SAP Basis/business review.
- `GET /sap-phase4-handoff-report` returns `ready-for-review` only for non-production evidence with payment execution disabled.

## Release Evidence

- CI result link or local command output summary.
- Agent eval result summary.
- SAP mock or DEV/Sandbox smoke result summary.
- Phase 4 handoff report summary, Markdown review artifact, and persistent evidence store driver.
- Browser QA notes for desktop and mobile.
- Browser QA notes for the full Web portal mock flow: create, advance, confirm, result.
- Rollback and compensation review note.
