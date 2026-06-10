# Definition Of Done

## Summary

A feature is not complete when the happy path works once. For SAP Agent Platform, done means the feature is typed, tested, auditable, recoverable, and aligned with human confirmation policy.

## General Completion Standard

Every shipped change must have:

- clear user or platform behavior
- TypeScript types or Zod schemas where API contracts are involved
- focused tests for deterministic logic
- readable error states
- audit event coverage for process-impacting actions
- no direct frontend calls to Agent internals, SAP Tools, or SAP endpoints
- no raw SOAP/XML construction outside `sap-rfc.client.ts`

## Agent Feature Standard

Agent behavior is done only when:

- required fields are validated by code or schema
- follow-up questions are deterministic enough to test
- high-risk stages enter `WaitingUser` by default
- LLM output cannot bypass permission, confirmation, or commit rules
- SAP document numbers are taken only from Tool output
- failure states include user-readable explanation

## Business Tool Standard

Business Tool changes are done only when:

- `check` and `execute` responsibilities are separated
- input and output schemas are defined
- risk level and default execution policy are set
- errors return normalized business and technical details
- write success triggers commit where required
- Tool runs are auditable

## Frontend Standard

Frontend changes are done only when:

- desktop and mobile layouts are readable
- chat, stage status, confirmation, and result panels do not overlap
- high-risk confirmations are visually clear
- Payment screens say proposal/status, not direct payment execution
- state can be refreshed or reloaded from API once persistence exists
- SAP results are business summaries, not raw XML

## Release Standard

A release candidate must pass:

```bash
npm test
npm run typecheck
npm run build
```

It must also pass relevant smoke tests, Agent evals, and SAP mock or DEV/Sandbox checks described in the release checklist.

