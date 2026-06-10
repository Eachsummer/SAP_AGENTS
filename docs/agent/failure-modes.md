# Agent Failure Modes

## Summary

This document defines expected handling for common Agent and SAP process failures. Failures should leave the process understandable, recoverable, and auditable.

## Missing Or Ambiguous Input

Expected behavior:

- remain in `Collecting`
- ask focused follow-up questions
- preserve known fields
- do not call a Business Tool

## Conflicting User Input

Expected behavior:

- show the conflict
- ask user to choose or correct
- record the correction in messages and audit events
- re-run readiness checks

## SAP Business Error

Expected behavior:

- enter `Error`
- show normalized `RETURN`
- explain likely business cause
- allow correction when user input can fix the problem
- avoid automatic retry for authorization or master-data errors

## SAP Network Or Timeout Failure

Expected behavior:

- record technical failure
- keep Tool execution idempotency key
- retry only when policy allows
- show user that SAP result is not confirmed

## Duplicate Submission

Expected behavior:

- use idempotency key for write Tools
- avoid creating duplicate SAP documents
- show existing result when duplicate request maps to completed execution

## Confirmation Timeout

Expected behavior:

- keep process in `WaitingUser` or mark checkpoint expired according to policy
- do not execute high-risk action automatically
- allow user to refresh details before confirming again

## User Edits After Check

Expected behavior:

- return to `Collecting` or `Checking`
- invalidate stale confirmation previews
- re-run Tool check before execution

