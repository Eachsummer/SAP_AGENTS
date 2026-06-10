# Frontend Design System

## Summary

The frontend is an AI Web Portal for SAP ProcureFlow work. It should feel like a calm enterprise Agent control tower, not a landing page and not a SAP GUI clone.

The visual direction is based on the VoltAgent Claude design reference:

- warm cream canvas
- coral primary actions
- dark execution surfaces
- serif display headings
- humanist sans UI text
- restrained radius and borders
- clear, business-dense panels

## Design Tokens

Current palette:

```text
canvas              #faf9f5
surface-soft        #f5f0e8
surface-card        #efe9de
surface-dark        #181715
surface-dark-raised #252320
ink                 #141413
body                #3d3d3a
muted               #6c6a64
hairline            #e6dfd8
primary             #cc785c
primary-active      #a9583e
success             #5db872
warning             #d4a017
error               #c64545
```

Typography:

- Display headings: serif stack such as `Georgia, Times New Roman, serif`
- Body/UI: `Inter, ui-sans-serif, system-ui`
- Code/SAP console: monospace stack
- Letter spacing should remain `0` for normal UI text.

Radius:

- standard controls: `8px`
- large panels: `12px`
- avoid overly rounded enterprise cards unless there is a specific interaction reason

## Page Model

First-version pages:

```text
/
  SAP Agent Platform workbench

/agents/procure-flow
  ProcureFlow Agent workbench

/processes
  process list

/processes/:id
  process detail

/processes/:id/confirm
  human confirmation page

/sap-results/:id
  SAP result summary
```

## Workbench Layout

The platform workbench (`/`) is an entry and overview surface. It shows Agent Catalog, unified process summary, pending confirmations, system status, and platform shortcuts. It must not contain the ProcureFlow AI conversation or stage execution controls.

The ProcureFlow workbench (`/agents/procure-flow`) uses three zones:

```text
left: conversation and natural-language input
center: process timeline and business document summary
right: confirmation panel and SAP execution console
```

This layout is intentional:

- conversation captures intent
- structured panels confirm facts
- timeline explains where the process is
- confirmation panel handles responsibility
- collapsed technical detail keeps SAP Tool execution traceable without making command-line output the main UI

## Interaction Rules

- Use the platform homepage for choosing an Agent and reviewing cross-Agent status.
- Use business Agent pages for conversation and workflow execution.
- Use conversation for intent and explanation.
- Use forms/cards for factual confirmation.
- Use state badges for process status.
- Use a dedicated confirmation panel/page for high-risk actions.
- Use result pages for SAP document summaries and next-step guidance.
- Show business draft fields as editable rows/cards, not JSON by default.
- Keep technical SAP execution details collapsed behind a `技术详情` control unless the user needs troubleshooting context.

## What Not To Build

- Do not add a marketing hero.
- Do not make a generic admin dashboard.
- Do not recreate SAP GUI.
- Do not expose arbitrary BAPI/RFC selectors.
- Do not put all fields on screen at once unless the workflow needs them.
- Do not hide high-risk SAP actions behind a casual chat-only confirmation.
- Do not make command-line or JSON output the primary user-facing SAP result.

## Responsive Rules

- Desktop should preserve the three-zone workbench when space allows.
- Mobile should stack conversation, process, and confirmation sections vertically.
- Text must not overlap or rely on viewport-width font scaling.
- Primary controls must remain visible and readable on mobile.

## Visual QA Checklist

Before claiming frontend work is complete, check:

- warm Claude-inspired palette is preserved
- primary actions use coral
- SAP execution console uses dark surface
- headings are readable and not awkwardly clipped
- cards/panels are not nested unnecessarily
- mobile layout has no horizontal overflow
- confirmation action is visually distinct from normal navigation

## Prototype References

The generated frontend prototype references live in:

```text
docs/frontend/prototypes/sap-agent-platform/
docs/frontend/prototypes/procure-flow/
```

Use these images as visual references for future frontend implementation:

- `sap-agent-platform/index.html`
- `sap-agent-platform/demo.html`
- `sap-agent-platform/00-platform-workbench.png`
- `sap-agent-platform/01-agent-catalog.png`
- `sap-agent-platform/02-unified-process-list.png`
- `sap-agent-platform/03-procure-flow-app-detail.png`
- `sap-agent-platform/04-cross-agent-human-checkpoint.png`
- `00-workbench-overview.png`
- `01-pr-create.png`
- `02-po-create.png`
- `03-gr-confirmation.png`
- `04-invoice-verification.png`
- `05-payment-proposal-status.png`
- `06-mobile-human-checkpoint.png`
