# Operations Runbook

## Summary

This runbook captures how to run, observe, and recover the SAP Agent Platform during local development and future DEV/Sandbox operation. ProcureFlow is the first business agent hosted by this runtime.

## Local Commands

```bash
npm run dev:api
npm run dev
```

Expected local endpoints:

```text
http://localhost:4000/procure-flow-processes
http://localhost:3000
```

## Operational Concerns

- Keep SAP credentials in environment variables or a secrets manager, never in source code.
- Separate DEV/Sandbox configuration from production configuration.
- Log process state transitions, Tool runs, and SAP `RETURN` messages.
- Add queue retry and dead-letter handling when BullMQ is introduced.
- Add health checks for Web, API, database, Redis, and SAP reachability.
- Follow [Observability](observability.md) for logs, metrics, traces, dashboards, and alerts.
- Follow [Incident Response](incident-response.md) for SAP write, Agent output, confirmation, and secret incidents.
- Follow [Support Playbook](support-playbook.md) when investigating a user-reported process issue.

## Recovery Notes

- Failed SAP business actions should leave the process in `Error`.
- User-correctable failures should allow returning to `Collecting` or `Checking`.
- High-risk actions should not retry automatically after user confirmation expires or SAP returns an authorization error.
- Software rollback is described in [Rollback And Compensation](../devops/rollback.md).
- Environment boundaries are described in [Environments](../devops/environments.md).
