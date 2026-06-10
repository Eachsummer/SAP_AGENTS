# ProcureFlow Agent

## Summary

ProcureFlow is the first SAP business agent hosted by the SAP Agent Platform. It covers the procurement-to-payment flow:

```text
PR -> PO -> GR -> IV -> Payment proposal/status
```

## Platform Registration

```text
agentKey: procure-flow
displayName: SAP ProcureFlow Agent
target code path today: apps/api/src/procure-flow/
target code path later: apps/api/src/agents/procure-flow/
```

## Stages

```text
PR, PO, GR, IV, PAYMENT
```

Each stage uses the shared platform status model:

```text
Collecting -> Checking -> WaitingUser -> Running -> Done/Error
```

## Business Boundary

- PR and PO can be highly automated in DEV/Sandbox when required fields are complete.
- GR, IV, and Payment proposal require human confirmation by default.
- Payment remains proposal and status tracking only in v1.
- ProcureFlow must use platform Business Tools and `sap-rfc.client.ts`; it must not build SOAP/XML directly.
