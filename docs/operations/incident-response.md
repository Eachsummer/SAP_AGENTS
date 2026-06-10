# Incident Response

## Summary

Incident response defines how to react when Agent behavior, SAP execution, credentials, or user confirmation creates risk.

## Incident Types

- SAP write failure
- duplicate SAP document creation
- user confirmed wrong data
- Agent gave misleading recommendation
- SAP authorization failure affecting many users
- secret exposure
- payment boundary violation

## Immediate Actions

1. Identify process id and user.
2. Capture current stage, status, Tool execution, and SAP `RETURN`.
3. Pause related high-risk automation if necessary.
4. Notify process owner and technical owner.
5. Preserve audit evidence.

## SAP Write Incidents

If SAP documents were created:

- record document numbers
- confirm whether commit occurred
- follow SAP-approved reversal or correction process
- record compensation action
- do not rely on code rollback as business reversal

## Agent Output Incidents

If the Agent produced unsafe or misleading text:

- capture prompt version and model output category
- check deterministic validation result
- update eval cases
- adjust prompt or code policy depending on root cause

## Secret Incidents

If a credential is exposed:

- rotate or revoke secret
- inspect access logs
- remove exposed material from future artifacts
- review impacted environments

## Closure Criteria

An incident is closed when:

- business impact is understood
- technical root cause is documented
- compensation or correction is completed where needed
- tests or evals are updated
- owners sign off on prevention action

