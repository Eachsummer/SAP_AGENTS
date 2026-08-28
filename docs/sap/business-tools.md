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

`execute()` must receive a `ToolContext` derived from the process runtime configuration. It must not use hard-coded SAP system/client values.

Runtime context must include:

- active or process-snapshotted SAP system summary
- active or process-snapshotted LLM provider summary
- mock/write/payment execution flags
- process id and actor identity

Mock-stage Tool results should still record a safe execution summary, for example:

```json
{
  "executionMode": "mock",
  "sapSystemKey": "s4-test-600",
  "sapClient": "600",
  "llmProviderKey": "anthropic-compatible-default",
  "modelName": "procure-flow-test-model",
  "writeEnabled": false,
  "paymentExecutionEnabled": false
}
```

This is audit and user-explanation metadata, not a raw SAP payload.

## SAP Mapping Principles

- Tool names are business names.
- BAPI/RFC names are implementation details.
- SOAP body creation belongs in `sap-rfc.client.ts`.
- Business Tool to SAP function mapping belongs in the backend SAP module only. Agent prompts, frontend controls, MCP descriptors, and platform capability summaries must show business Tool names, not raw function selectors.
- In real SAP mode, the mapped SAP function must be present in the active SAP system `allowedBapis` allowlist before the Tool may call the SAP executor.
- SAP `RETURN` messages must be normalized before returning to the Agent or frontend.
- Raw XML must not be shown to business users.
- Write actions must handle transaction commit consistently: do not commit after business errors, check commit `RETURN`, and return a readable failure if commit returns an error or cannot be reached.
- Tool execution must branch from `ToolContext`: mock mode returns deterministic results; real mode must enter `sap-rfc.client.ts` only after DEV/Sandbox validation and approved write policy.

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

Current internal payload baseline:

- `create_purchase_order` supplies header/item change indicators and delivery schedule structures required by the standard PO create pattern.
- Goods movement simulation/posting supplies posting and document dates, PO item, movement type `101`, and purchase-order movement indicator; only simulation carries `TESTRUN`.
- Invoice verification supplies a PO-based invoice item reference with item amount, quantity, and unit.
- These mappings remain subject to SAP Basis/functional validation per target S/4HANA version and company customizing.

## Guardrails

- Do not let the Agent select arbitrary RFC names.
- Do not call a mapped SAP function that is missing from the active system allowlist.
- Do not let prompts decide whether a commit is needed.
- Do not treat a successful HTTP 200 as SAP business success. Parse `RETURN`.
- Do not treat business BAPI success as final success until required commit also succeeds or returns no SAP error.
- Do not execute payment directly in v1.
- Do not add production SAP credentials to source code.
- Do not bypass confirmation for GR, IV, or payment proposal without a documented policy change.
