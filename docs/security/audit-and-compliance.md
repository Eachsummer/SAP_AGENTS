# Audit And Compliance

## Summary

This document defines the target audit and compliance expectations for the SAP Agent Platform. ProcureFlow is the first business agent covered by these rules. This document complements the permissions document by focusing on what evidence must be retained.

## Required Evidence

- User identity and SAP execution identity.
- Process ID, stage, status, and transition reason.
- Extracted fields and user-confirmed fields.
- Human confirmation timestamp and confirmed action.
- Business Tool name, risk level, and execution mode.
- SAP function mapping used internally by the Tool.
- Normalized SAP `RETURN` messages.
- SAP document numbers created or referenced.

## Compliance Guardrails

- Do not log passwords, session tokens, or SAP credentials.
- Mask sensitive vendor, bank, and payment data where required.
- Keep direct payment execution out of v1.
- Preserve enough evidence to explain who approved what, what SAP action was executed, and what SAP returned.

## Open Items

- Retention period.
- Log masking policy.
- Production audit export format.
- Alignment with company internal control requirements.
