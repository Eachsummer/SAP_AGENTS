# SAP Business Tools

## Summary

SAP Business Tools are the safe boundary between SAP business agents and SAP. The Agent calls business actions; Tool implementations handle BAPI/RFC mapping, validation, confirmation policy, SOAP/RFC execution, and SAP result normalization.

Do not expose raw BAPI/RFC functions directly to the Agent.

## Tool Boundary

```mermaid
flowchart LR
  Agent[SAP Business Agent] --> Tool[Business Tool]
  Tool --> Check[check input/risk/confirmation]
  Tool --> Execute[execute business action]
  Execute --> RFC[sap-rfc.client.ts]
  RFC --> SOAP[/sap/bc/soap/rfc]
  SOAP --> BAPI[SAP BAPI/RFC]
```

## First-Version Tools

| Tool | Stage | Risk | Default execution | Notes |
| --- | --- | --- | --- | --- |
| `create_purchase_requisition` | `PR` | medium | auto | Create PR when required fields are present |
| `create_purchase_order` | `PO` | medium | auto | Create PO when vendor/material/quantity/plant are ready |
| `simulate_goods_receipt` | `GR` | medium | auto | Simulation before actual inventory posting |
| `post_goods_receipt` | `GR` | high | confirm | Real GR posting; must handle commit after success |
| `verify_invoice` | `IV` | high | confirm | Invoice verification or parking; exact SAP mapping needs validation |
| `create_payment_proposal` | `PAYMENT` | high | confirm | Payment proposal only, not real payment execution |
| `query_payment_status` | `PAYMENT` | low | auto | Query downstream payment status |

## Tool Contract

Every Tool should expose the same conceptual contract:

```ts
type SapBusinessTool<Input, Output> = {
  agentKey: string;
  name: string;
  stage: string;
  description: string;
  riskLevel: "low" | "medium" | "high";
  defaultExecution: "auto" | "confirm" | "simulate_then_confirm";
  check(input: Input, ctx: ToolContext): Promise<ToolCheckResult>;
  execute(input: Input, ctx: ToolContext): Promise<Output>;
};
```

`check()` is for readiness, required fields, warnings, preview data, and confirmation requirements.

`execute()` is for the actual SAP business action. It must assume input is already validated and confirmation has already happened when required.

## SAP Mapping Principles

- Tool names are business names.
- BAPI/RFC names are implementation details.
- SOAP body creation belongs in `sap-rfc.client.ts`.
- SAP `RETURN` messages must be normalized before returning to the Agent or frontend.
- Raw XML must not be shown to business users.
- Write actions must handle transaction commit consistently.

Known or likely mappings:

| Tool | Likely SAP mapping |
| --- | --- |
| `create_purchase_requisition` | `BAPI_REQUISITION_CREATE` or system-specific alternative |
| `create_purchase_order` | `BAPI_PO_CREATE1` |
| `simulate_goods_receipt` | `BAPI_GOODSMVT_CREATE` with simulation/test run where available |
| `post_goods_receipt` | `BAPI_GOODSMVT_CREATE` + `BAPI_TRANSACTION_COMMIT` |
| `verify_invoice` | `BAPI_INCOMINGINVOICE_CREATE` or system-specific invoice verification/parking RFC |
| `create_payment_proposal` | SAP payment proposal function/report integration to be validated |
| `query_payment_status` | FI/AP payment status query RFC/report wrapper to be validated |

## Guardrails

- Do not let the Agent select arbitrary RFC names.
- Do not let prompts decide whether a commit is needed.
- Do not treat a successful HTTP 200 as SAP business success. Parse `RETURN`.
- Do not execute payment directly in v1.
- Do not add production SAP credentials to source code.
- Do not bypass confirmation for GR, IV, or payment proposal without a documented policy change.
