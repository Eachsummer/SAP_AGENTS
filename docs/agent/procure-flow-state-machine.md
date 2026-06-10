# ProcureFlow Agent State Machine

## Summary

The ProcureFlow Agent uses one shared lifecycle for every business stage. This keeps the process explainable, recoverable, and safe enough for SAP write actions.

The ProcureFlow stages are:

```text
PR -> PO -> GR -> IV -> PAYMENT
```

Each stage uses:

```text
Collecting -> Checking -> WaitingUser -> Running -> Done/Error
```

## State Diagram

```mermaid
stateDiagram-v2
  [*] --> Collecting
  Collecting --> Checking: required fields ready
  Checking --> WaitingUser: needs confirmation
  Checking --> Running: safe to execute
  WaitingUser --> Collecting: user edits input
  WaitingUser --> Running: user confirms
  Running --> Done: SAP success
  Running --> Error: SAP/business error
  Error --> Collecting: fix input
  Error --> Checking: retry check
  Done --> [*]
```

## State Definitions

| State | Meaning | Typical behavior |
| --- | --- | --- |
| `Collecting` | Agent is collecting or extracting business input | Parse natural language, fill draft fields, ask for missing values |
| `Checking` | Input is ready for validation | Check required fields, risk, authorization assumptions, and whether confirmation is required |
| `WaitingUser` | Human participation is required | Show preview, risk reason, and confirmation action in the portal |
| `Running` | Tool execution is in progress | Call the selected SAP Business Tool |
| `Done` | Stage completed successfully | Store SAP document/result and move to next stage when applicable |
| `Error` | SAP or business validation failed | Explain error and route user toward fixing input or retrying checks |

## Default Stage Policy

| Stage | Default behavior | Confirmation policy |
| --- | --- | --- |
| `PR` | Higher automation | Auto-run when required fields are present |
| `PO` | Higher automation | Auto-run unless vendor, price, payment terms, or authorization is uncertain |
| `GR` | Controlled posting | Confirm by default because it affects inventory |
| `IV` | Controlled accounting action | Confirm by default because it affects AP/accounting |
| `PAYMENT` | Proposal/status only | Confirm proposal; do not execute payment directly in v1 |

## LangGraph Relationship

LangGraph provides the Agent orchestration boundary. The deterministic state machine owns the actual transition rules.

Current planned node names:

```text
collectInput
checkReadiness
waitUser
runTool
observeResult
```

The Agent may use LLM capabilities for understanding, field extraction, explanation, and next-step wording. It must not use LLM-only judgment for permission, commit, or high-risk execution decisions.

## Required Persistence Fields

When persistence is added, store at least:

```text
processId
requester domain account
SAP user mapping status
current stage
current state
stage input
validation result
confirmation record
selected tool
SAP result
SAP RETURN messages
audit log
createdAt / updatedAt
```

This is intentionally lighter than full event sourcing, but enough for recovery and review.
