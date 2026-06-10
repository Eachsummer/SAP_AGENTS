# SAP Mock Strategy

## Summary

Mock SAP Tools let the platform validate product flow, state transitions, UI, audit, and error handling before real SAP DEV/Sandbox integration.

## Mock Modes

### Success

Return realistic document numbers and success `RETURN` messages:

- PR number
- PO number
- material document number
- invoice verification result
- payment proposal id or status

### Warning

Return success with warning messages, such as:

- supplier defaulted
- price variance within tolerance
- delivery date adjusted
- tax code requires review

### Business Error

Return business errors, such as:

- material not maintained
- supplier blocked
- purchasing organization invalid
- quantity exceeds allowed threshold
- invoice mismatch

### Authorization Error

Return an error that requires user or SAP security action. Do not auto-retry.

### Network Failure

Return transient technical failure. Retry only if the Tool policy allows it and idempotency is safe.

## Commit Simulation

Mock write Tools should explicitly simulate commit behavior. A successful write result should include whether commit would have been called.

## Mock Data Rules

- Use synthetic company codes, suppliers, materials, and document numbers.
- Do not imply real SAP posting.
- Keep Payment as proposal/status only.
- Preserve normalized `RETURN` shape so UI and Agent explanation can be tested.

## Acceptance Criteria

- Full ProcureFlow can run without SAP connectivity.
- High-risk stages still require confirmation.
- SAP result panels show normalized messages.
- Error states can be reproduced deterministically.

