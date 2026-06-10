# Business Tool Contract

## Summary

Business Tools are the only Agent-facing interface for SAP business actions. They hide BAPI/RFC names, SOAP/XML, commit behavior, and SAP transport details.

## Required Shape

Every Tool should define:

- `agentKey`
- `name`
- `stage`
- input schema
- output schema
- risk level
- default execution policy
- `check(input, ctx)`
- `execute(input, ctx)`

## `check` Responsibilities

`check` should:

- validate required input
- check master-data assumptions when possible
- evaluate risk and confirmation need
- produce user-readable warnings
- avoid SAP writes

## `execute` Responsibilities

`execute` should:

- perform the approved business action
- call SAP only through `sap-rfc.client.ts`
- normalize SAP `RETURN`
- call commit where required after business success
- return document numbers only from SAP or mock Tool output
- emit audit-relevant execution metadata

## Idempotency

Write Tools should accept or create an idempotency key. Repeated execution with the same key should not create duplicate SAP documents when the previous execution succeeded.

## Retry Policy

Automatic retry may be used for transient technical failures. It must not be used for:

- authorization errors
- master-data errors
- user input errors
- expired confirmations
- Payment execution, which is outside MVP

## Error Format

Tool errors should include:

- business message
- technical message
- SAP message type/code/source when available
- retry eligibility
- user correction hint when available

