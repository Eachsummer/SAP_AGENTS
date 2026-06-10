# SAP Agent Platform Prototype

This directory contains frontend prototype references for the SAP Agent Platform. These assets complement the existing ProcureFlow-specific prototype set.

## Purpose

The ProcureFlow images cover the first business application: procurement-to-payment. This platform prototype set covers the broader product shell:

- multiple SAP business agents hosted by one platform
- unified `/agent-processes` process queue
- shared human confirmation pattern
- shared SAP execution console
- ProcureFlow as the first app, not the whole platform

## Files

| File | Purpose | Source |
| --- | --- | --- |
| `demo.html` | Main interactive multi-page prototype for platform and ProcureFlow workflows | Code-native HTML/CSS/JS |
| `demo.css` | Interactive demo design tokens, layout, and responsive CSS | Code-native CSS |
| `demo.js` | Interactive demo local state, view routing, chat, confirmation, and console simulation | Code-native JavaScript |
| `index.html` | Static browser prototype for design and implementation review | Code-native HTML |
| `styles.css` | Prototype design tokens, layout, responsive CSS | Code-native CSS |
| `00-platform-workbench.png` | Platform overview with catalog, process queue, checkpoint, and console | Built-in `image_gen` |
| `01-agent-catalog.png` | Multi-agent application catalog | Built-in `image_gen` |
| `02-unified-process-list.png` | Unified `/agent-processes` queue | Built-in `image_gen` |
| `03-procure-flow-app-detail.png` | ProcureFlow as first platform business app | Built-in `image_gen` |
| `04-cross-agent-human-checkpoint.png` | Shared high-risk confirmation view | Local rendered fallback |

## Open The Static Prototype

Open the main interactive demo directly in a browser:

```text
docs/frontend/prototypes/sap-agent-platform/demo.html
```

The original static reference is still available:

```text
docs/frontend/prototypes/sap-agent-platform/index.html
```

Both prototypes are local-only and do not call any API. `demo.html` is the primary implementation reference for future `apps/web` development because it includes multi-view navigation, Agent conversation, ProcureFlow confirmation, and SAP console state changes.

## Visual Direction

The prototype follows the project frontend design system:

- warm cream canvas `#faf9f5`
- coral primary action `#cc785c`
- dark SAP execution console `#181715`
- restrained 8-12px radius
- business-dense enterprise panels
- semantic UI text and controls

The prototype must not become:

- a marketing landing page
- a SAP GUI clone
- an arbitrary BAPI/RFC launcher
- a direct payment execution UI

## Prompt Constraints Used

Common prompt:

```text
Use case: ui-mockup
Asset type: SAP Agent Platform enterprise prototype screen
Style: polished enterprise SaaS UI screenshot, Claude/VoltAgent warm enterprise interface
Palette: warm cream canvas, coral primary CTA, dark SAP execution console, soft borders
Constraints: not a marketing page, not SAP GUI clone, no arbitrary BAPI selector, readable Chinese labels, business-dense but calm
```

Required text across platform screens:

```text
SAP Agent Platform
SAP ProcureFlow Agent
agentKey: procure-flow
/agent-processes
```

Safety constraint:

```text
Payment proposal and payment status only; do not show direct payment execution.
```

## Generation Notes

The first four PNG files were generated with the built-in `image_gen` tool and copied into this workspace from Codex's generated image directory.

`04-cross-agent-human-checkpoint.png` was intended to be generated with the same built-in imagegen workflow. The tool repeatedly returned `TooManyRequests`, so the current file is a local rendered fallback using the same visual tokens to keep the prototype set complete and non-broken. It can be replaced later with an imagegen version using the same prompt constraints.
