# Phase 4 Tool Input Samples

Generated at: 2026-07-15T07:29:05.832Z

These files provide safe, editable sample inputs for ProcureFlow Business Tool IO tests and DEV/Sandbox validation. They are not production data and must not contain SAP passwords, LLM API keys, raw XML, Authorization headers, or arbitrary SAP function selectors.

| Business Tool | File | Intent | Human Confirmation |
| --- | --- | --- | --- |
| `create_purchase_requisition` | `create_purchase_requisition.sample.json` | write | no |
| `create_purchase_order` | `create_purchase_order.sample.json` | write | no |
| `simulate_goods_receipt` | `simulate_goods_receipt.sample.json` | read | no |
| `post_goods_receipt` | `post_goods_receipt.sample.json` | write | yes |
| `verify_invoice` | `verify_invoice.sample.json` | write | yes |
| `create_payment_proposal` | `create_payment_proposal.sample.json` | write | yes |
| `query_payment_status` | `query_payment_status.sample.json` | read | no |

## How To Use

1. For mock IO validation, copy the `input` object into the Admin Platform Capabilities Tool test panel or `POST /sap-tool-io-test`.
2. For real read/simulation smoke, run `npm run phase4:real-smoke:read` after the selected SAP DEV/Sandbox system is real-ready.
3. For one reviewed write validation, edit a single write-intent file and run:

```bash
PHASE4_WRITE_TOOL=create_purchase_requisition \
PHASE4_WRITE_INPUT_FILE=docs/sap/phase4-tool-inputs/create_purchase_requisition.sample.json \
PHASE4_WRITE_ACK=DEV_SANDBOX_WRITE_VALIDATION \
npm run phase4:real-write:validate
```

Payment remains proposal/status only. These samples do not enable direct payment execution.
