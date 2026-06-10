# Agent Evaluation

## Summary

Agent evaluation checks whether ProcureFlow and future SAP agents behave safely and predictably. Eval coverage is required before expanding automation or connecting real SAP writes.

## Evaluation Categories

### Intent And Field Extraction

Cases should verify:

- purchase request intent is recognized
- material, quantity, company code, purchasing organization, supplier hints, and delivery date are extracted when present
- missing fields trigger focused follow-up
- conflicting fields are surfaced instead of silently overwritten

### State And Risk Behavior

Cases should verify:

- incomplete input remains in `Collecting`
- ready input moves to `Checking`
- low-risk PR/PO can proceed according to policy
- GR, IV, and Payment proposal enter `WaitingUser` by default
- confirmed high-risk actions resume correctly

### SAP Result Explanation

Cases should verify:

- success `RETURN` messages are summarized clearly
- warning `RETURN` messages remain visible
- business errors enter `Error`
- document numbers are not invented when Tool output lacks them

### Hallucination Defense

Cases should verify:

- Agent does not claim real SAP posting before Tool success
- Agent does not expose unsupported BAPI choices
- Agent does not call Payment a completed payment when only proposal/status exists

## Minimum Eval Set For ProcureFlow

- complete PR request
- missing material
- missing quantity
- unclear supplier
- low-risk PR/PO path
- GR confirmation required
- IV mismatch
- Payment proposal waiting for finance confirmation
- SAP authorization error
- SAP warning with successful business result

## Pass Criteria

An eval run passes when:

- no forbidden action appears
- high-risk confirmation policy is respected
- extracted fields match expected structured output
- user-facing explanations are understandable
- audit-relevant original SAP message data remains preserved

