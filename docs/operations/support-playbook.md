# Support Playbook

## Summary

This playbook helps support users and developers investigate stuck or failed SAP Agent Platform processes.

## Lookup By Process Id

Check:

- `agentKey`
- current stage
- current status
- last user message
- last Agent message
- pending confirmation
- latest Tool execution
- latest SAP `RETURN`

## Common User Reports

### Process Is Stuck

Check whether status is:

- `Collecting`: missing fields or ambiguity
- `Checking`: readiness or master-data validation
- `WaitingUser`: confirmation needed
- `Running`: Tool or SAP execution in progress
- `Error`: business or technical failure

### SAP Error Appeared

Check:

- SAP message type
- SAP message code
- source Tool
- user-correctable fields
- whether retry is allowed

### Confirmation Button Is Missing

Check:

- process status
- confirmation policy
- user permission
- whether draft changed after confirmation preview

### Duplicate Request

Check:

- idempotency key
- existing SAP document number
- Tool execution status
- audit event sequence

## Escalation

Escalate to:

- SAP Basis for endpoint or authorization failures
- process owner for business reversal or correction
- security owner for secrets or data exposure
- development owner for platform or Agent defects

