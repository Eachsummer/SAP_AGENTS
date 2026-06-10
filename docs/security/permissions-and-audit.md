# Security, Permissions, Human Confirmation, And Audit

## Summary

This project assumes company domain accounts are the entry identity. SAP user mapping and SSO details are not finalized yet, so v1 must keep identity handling adaptable.

The Agent must never be the sole authority for SAP write permission or high-risk execution.

## Identity Model

Known direction:

```text
company domain account
-> optional SAP user mapping
-> action permission check
-> human confirmation when required
-> SAP Tool execution
```

The implementation should preserve:

- `domainAccount`
- optional `sapUser`
- confirmation user
- process id
- selected SAP system/client

Do not hard-code production SAP users or credentials in source code.

## Permission Principles

- Permission checks must be deterministic code or SAP-backed checks, not prompt-only decisions.
- Agent output can explain permission status, but cannot grant permission.
- If SAP user mapping is unknown, high-risk write actions should require explicit confirmation or be blocked in production.
- Technical users, if used, must be restricted and auditable.

## Human Confirmation Policy

Default v1 policy:

| Action area | Default |
| --- | --- |
| PR creation | auto when fields are ready |
| PO creation | auto when fields are ready and no risk warning exists |
| GR posting | human confirmation |
| Invoice verification | human confirmation |
| Payment proposal | human confirmation |
| Real payment execution | out of scope |

Human confirmation must include:

- action name
- current stage
- selected Tool
- key business fields
- risk reason
- preview payload
- confirming domain account
- confirmation timestamp

## Audit Requirements

At minimum, audit records should capture:

```text
process id
requester domain account
current stage and state
user input summary
extracted/validated input
selected Tool
confirmation status and actor
SAP function mapping when known
SAP document number
SAP RETURN messages
error or retry history
createdAt / updatedAt
```

Raw SAP XML may be stored for technical debugging if protected, but it should not be the normal business-facing audit view.

## Production Readiness Caveat

Before production use, the project needs explicit decisions on:

- SSO or SAP user mapping
- technical user usage
- SAP authorization checks
- credential storage
- audit retention
- confirmation policy by company code, amount, plant, purchasing group, and document type
- real payment integration boundary

Until those are settled, treat the system as DEV/Sandbox automation only.
