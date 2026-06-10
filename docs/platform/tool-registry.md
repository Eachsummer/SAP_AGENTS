# Platform Tool Registry

## Summary

The Tool Registry is the shared lookup boundary for SAP Business Tools across all SAP agents.

## Contract

Every Tool is registered with:

```ts
type BusinessTool = {
  agentKey: string;
  name: string;
  stage: string;
  description: string;
  riskLevel: "low" | "medium" | "high";
  defaultExecution: "auto" | "confirm" | "simulate_then_confirm";
  check(input, ctx): Promise<ToolCheckResult>;
  execute(input, ctx): Promise<Output>;
};
```

## Rules

- Tool names are business actions, not BAPI/RFC names.
- Tools are looked up by `agentKey + toolName`.
- A Tool may map to SAP BAPI/RFC internally, but the Agent and frontend must not select raw RFC names.
- Write actions must use the SAP client commit policy and normalize SAP `RETURN` messages.
- Platform code can list and route Tools; business-specific validation belongs inside the Tool or the owning Agent.

## First Tool Namespace

```text
agentKey: procure-flow
tools:
  create_purchase_requisition
  create_purchase_order
  simulate_goods_receipt
  post_goods_receipt
  verify_invoice
  create_payment_proposal
  query_payment_status
```
