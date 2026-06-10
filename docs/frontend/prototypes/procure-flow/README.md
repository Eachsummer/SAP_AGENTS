# ProcureFlow Prototype Images

These prototype images are project-bound visual references for the SAP ProcureFlow Agent. They were generated with the built-in `image_gen` tool and copied into this workspace from Codex's generated image directory.

The images are for design review, documentation, and future frontend implementation guidance. They are not runtime assets for the current Next.js app.

## Visual Direction

All screens follow the same visual system:

- SAP ProcureFlow Agent enterprise workbench
- Claude/VoltAgent warm canvas style
- warm cream background `#faf9f5`
- coral primary action `#cc785c`
- dark execution console `#181715`
- restrained 8-12px radius
- dense but readable business workflow panels

The prototypes should not be treated as:

- marketing landing pages
- SAP GUI replacements
- generic admin dashboards
- arbitrary BAPI/RFC launchers

## Prototype Set

| File | Purpose | Prompt summary |
| --- | --- | --- |
| `00-workbench-overview.png` | Full ProcureFlow workbench overview | Three-column SAP ProcureFlow Agent screen with conversation, PR/PO/GR/IV/Payment timeline, document draft, RETURN messages, and `/sap/bc/soap/rfc` console |
| `01-pr-create.png` | Purchase requisition creation | Natural-language PR intake, field extraction, PR draft, item table, and create/save actions |
| `02-po-create.png` | Purchase order creation | PR-to-PO conversion with supplier, price, payment terms, validation messages, PO draft, and execution console |
| `03-gr-confirmation.png` | Goods receipt confirmation | GR `WaitingUser` checkpoint with inventory impact warning, movement type 101, simulation result, and commit-aware execution console |
| `04-invoice-verification.png` | Invoice verification | IV stage with three-way match, amount/tax/tolerance checks, duplicate invoice warning, and confirmation controls |
| `05-payment-proposal-status.png` | Payment proposal and status | Payment proposal review, due payable summary, confirmation checkpoint, and payment status tracking without direct payment execution |
| `06-mobile-human-checkpoint.png` | Mobile human checkpoint | Mobile single-column confirmation flow with risk reason, key fields, SAP RETURN summary, and clear confirm/edit actions |

## Prompt Constraints Used

Each prompt included these common constraints:

```text
Use case: ui-mockup
Asset type: SAP ProcureFlow Agent prototype screen
Style: polished enterprise SaaS UI screenshot, Claude/VoltAgent warm enterprise interface
Palette: warm cream canvas, coral primary CTA, dark execution console, soft borders
Constraints: not a marketing page, not SAP GUI clone, no arbitrary BAPI selector, readable Chinese labels
```

Payment-specific constraint:

```text
Payment proposal and payment status only; do not show direct payment execution.
```

## Source Reference

The prompts used the user-provided SAP P2P Agent screenshot as a visual/layout reference, then renamed the product to `SAP ProcureFlow Agent`.
