# SAP ProcureFlow Agent PRD

## Summary

SAP ProcureFlow Agent is the first business application on SAP Agent Platform. It supports a controlled procurement-to-payment flow:

```text
PR -> PO -> GR -> IV -> Payment proposal/status
```

The product goal is to reduce repetitive SAP process work while keeping confirmations, audit evidence, and SAP write boundaries explicit.

## Users And Jobs

- Requester: describes the purchase need and reviews the PR draft.
- Buyer: reviews supplier, price, delivery, and PO creation.
- Warehouse or receiving user: confirms goods receipt and understands inventory impact.
- Finance user: reviews invoice matching and payment proposal/status.
- Process owner: checks audit trail, risk flags, and exception handling.

## User Journey

1. User enters a natural-language request, such as creating a purchase request for laptops.
2. Agent extracts company code, purchasing organization, material, quantity, expected delivery date, requester, supplier hints, and notes.
3. Missing fields are requested through chat while known fields are shown in a structured draft.
4. Agent checks readiness, master-data assumptions, risk, and confirmation needs.
5. PR and PO can progress with higher automation when inputs are complete and risk is low.
6. GR, IV, and Payment proposal/status enter human confirmation by default.
7. SAP Tool results are shown as document numbers, RETURN messages, and next-step guidance.

## Functional Requirements

### PR Creation

- Accept natural language purchase intent.
- Extract draft PR fields.
- Ask follow-up questions for missing required fields.
- Show a PR draft preview before creation when confidence or required data is insufficient.
- Allow user adjustment of material, quantity, unit, delivery date, plant, purchasing organization, requester, and notes before creation.
- Save PR number after successful Tool execution.

### PO Creation

- Use PR context to prepare PO creation.
- Check supplier, purchasing organization, currency, price, and delivery date.
- Show warnings when supplier or price cannot be trusted.
- Allow user adjustment of supplier, purchase organization, price, currency, delivery date, and payment terms.
- Save PO number after successful Tool execution.

### Goods Receipt

- Default to human confirmation.
- Show PO item, quantity, plant, expected inventory impact, and risk flags.
- Support simulation before posting when available.
- Allow user adjustment of received quantity, storage location, batch, serial number, and movement type explanation before posting.
- Save material document number after posting.

### Invoice Verification

- Default to human confirmation.
- Show three-way matching summary: PO, GR, invoice.
- Surface price, quantity, tax, and supplier mismatches.
- Allow user adjustment of invoice number, invoice amount, tax amount, tax code, and matching difference.
- Save invoice verification result and SAP `RETURN`.

### Payment Proposal And Status

- Create or show payment proposal only.
- Track payment status and blockers.
- Do not execute real payment in MVP.
- Show finance confirmation requirement and audit context.
- Allow user adjustment of proposal amount, payment date, payment terms, and block/release explanation.

## AI Responsibilities

- Understand user intent.
- Extract structured fields.
- Ask concise follow-up questions.
- Explain SAP `RETURN` messages in business language.
- Recommend next actions based on deterministic process state.
- Keep participating between SAP steps by explaining why a process stopped, what the user can adjust, and what the Agent will do next.

## AI Non-Responsibilities

- Decide SAP authorization.
- Bypass human confirmation.
- Execute real payment.
- Invent SAP document numbers.
- Decide whether a write BAPI needs commit.

## Page Requirements

- Workbench: chat, process stage bar, draft details, pending actions, SAP result summary.
- Workbench right panel: show business draft fields and result cards, not raw JSON or command-line output by default.
- Process detail: current stage, status, business data, messages, audit events, and SAP executions.
- Confirmation page: risk, action preview, business impact, confirm/cancel controls.
- Result page: document numbers, RETURN messages, next-step guidance.

## Acceptance Criteria

- User can create a mock ProcureFlow process from a message.
- Missing material or quantity keeps the process in `Collecting`.
- Complete PR/PO low-risk path can progress automatically in mock mode.
- GR, IV, and Payment proposal require confirmation.
- Confirmed GR writes a mock material document result.
- SAP errors enter `Error` with readable explanation.
- Payment language never implies direct real payment execution.
