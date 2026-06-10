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

## Release Evidence

- CI result link or local command output summary.
- Agent eval result summary.
- SAP mock or DEV/Sandbox smoke result summary.
- Browser QA notes for desktop and mobile.
- Browser QA notes for the full Web portal mock flow: create, advance, confirm, result.
- Rollback and compensation review note.
