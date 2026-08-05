# ProcureFlow Navigation And Continuity Design

## Status

- Date: 2026-08-05
- Decision: approved for implementation planning
- Scope: ordinary-user navigation, ProcureFlow workbench continuity, confirmation, result, history, and compatibility routes
- Out of scope: visual redesign, real SAP BAPI integration, direct payment execution, administrator configuration behavior

## Problem

The current portal exposes overlapping routes and actions for the same ProcureFlow process. A user can operate from the Agent workbench, process detail, confirmation page, or SAP result page. Each page repeats stage information and offers competing actions. This makes it unclear where the user should work, whether a stage or the whole process is complete, and how to return without losing context.

The redesign establishes one canonical business workspace. A conversation maps to one process, high-impact confirmations remain in context, and list pages only locate or resume work.

## Design Decisions

1. ProcureFlow is completed in one continuous workbench.
2. One AI conversation maps to exactly one ProcureFlow process.
3. GR, IV, and Payment proposal confirmations open in the workbench right panel.
4. Process lists and notifications restore the canonical workbench instead of opening a second execution surface.
5. SAP results replace the confirmation panel in the same page.
6. Existing detail, confirmation, and result routes remain as compatibility redirects during migration.
7. Business users do not see platform implementation identifiers unless they explicitly open technical details.

## Information Architecture

### Ordinary User Navigation

```text
My Workbench     Procurement Assistant     My Processes     My Confirmations
我的工作台        采购助手                   我的流程          待我确认
```

| Navigation item | Route | Responsibility |
| --- | --- | --- |
| My Workbench | `/` | New request, pending confirmations, in-progress work, exceptions, and recent processes |
| Procurement Assistant | `/agents/procure-flow` | New conversation and ProcureFlow empty state |
| My Processes | `/processes` | Search, filter, and resume existing processes |
| My Confirmations | `/tasks` | Tasks that currently require the signed-in user |

The notification button deep-links to the affected process and panel. It does not open a disconnected generic notification page.

### Administrator Navigation

Ordinary users do not see system configuration or platform governance. Administrators receive one `Management Center` entry. SAP/LLM configuration, Agent Registry, Skills, Memory, MCP, Business Tools, and Tool tests remain internal tabs of that area.

## Canonical Routes

```text
/agents/procure-flow
  New conversation or first-entry empty state

/agents/procure-flow/processes/:id
  Restore one conversation, process, stage, draft, and panel state
```

The process id remains in the URL so refresh, deep links, browser history, support handoff, and authorization checks are deterministic.

### Compatibility Redirects

```text
/processes/:id
  -> /agents/procure-flow/processes/:id

/processes/:id/confirm
  -> /agents/procure-flow/processes/:id?panel=confirm

/sap-results/:id
  -> /agents/procure-flow/processes/:id?panel=result
```

Redirects preserve query parameters needed to locate a stage, audit event, or message. They must not trigger state transitions or Tool execution.

## Workbench Responsibilities

The workbench keeps a stable three-column structure on desktop and a predictable stacked order on mobile.

### AI Conversation

- Captures user intent and follow-up answers.
- Explains extracted fields, low-confidence values, validation issues, and next steps.
- Provides new conversation and history controls.
- Pins the current unresolved question or next action near the composer.
- Does not display raw Tool names, BAPI/RFC names, secret references, or internal status logs.

### Process Intelligence

- Shows PR, PO, GR, IV, and Payment proposal stages.
- Separates overall process status from current stage status.
- Explains why the process stopped, what the user must do, and what AI will do next.
- Exposes one primary action for the current state.

### Business Panel

- `draft`: edit stage-specific business fields.
- `confirm`: review impact, target system summary, and responsibility statement.
- `running`: show non-technical progress and prevent duplicate submission.
- `result`: show business document number, translated SAP result, and next action.
- `error`: show a readable cause and focus the field or action that can resolve it.

Technical details are collapsed by default and remain read-only for business users.

## State And Primary Actions

| State | Primary action | Expected transition |
| --- | --- | --- |
| `Collecting` | Complete draft | Ask a focused question or open the relevant draft field |
| `Checking` | Check business information | Produce missing-field, master-data, permission, and risk findings |
| `WaitingUser` | Review and confirm | Open the right confirmation panel without leaving the route |
| `Running` | None | Show progress and reject duplicate execution requests |
| `Done` | Continue to next stage | Initialize the next stage in the same workbench |
| `Error` | Correct and retry | Return to the draft with errors mapped to user-editable fields |

There is exactly one primary action per state. Secondary actions may save a draft, cancel edits, or open technical details, but must not duplicate the state transition.

## Draft And Confirmation Integrity

The business lifecycle is:

```text
AI understands request
-> draft generated
-> user reviews or edits
-> deterministic checks run
-> confirmation preview created
-> Business Tool executes
-> business result shown
-> next stage initialized
```

- A stage cannot become `Done` while required fields are missing.
- Editing a checked or confirmation-ready draft invalidates the previous check and confirmation preview.
- The process must return to `Checking` before execution.
- GR, IV, and Payment proposal require explicit confirmation by default.
- Confirmation includes the business object, key field changes, impact, target SAP environment summary, confirming user, and timestamp.
- Payment only creates a proposal or queries status. It never offers direct payment execution.

## Conversation And Process History

One history row represents one conversation and one process. The row uses a human-readable title as its primary label and the process id as secondary metadata.

Example:

```text
Office laptop purchase, 5 units, German headquarters
PF-DEMO-1785891432316-6YB57C
```

History groups processes by user-facing work state:

- Needs information
- Needs confirmation
- In progress
- Completed
- Exception

Opening history restores the same route, selected stage, current draft, panel mode, and latest unresolved AI message. Starting a new conversation creates a new process only after unsaved edits in the current process are saved or explicitly discarded.

## Entry And Return Rules

| Entry source | Destination behavior |
| --- | --- |
| My Workbench recent item | Restore the canonical workbench |
| My Processes row | Restore the canonical workbench |
| My Confirmations task | Restore workbench with `panel=confirm` |
| Notification | Restore workbench and focus the referenced message, risk, or panel |
| SAP document number | Open the result panel; an approved external link may open SAP GUI separately |
| Login timeout | Return to the original process and panel after successful authentication |
| Unauthorized deep link | Explain the missing permission and offer My Workbench as the safe destination |

Browser Back returns to the prior page or prior URL panel state. It does not reverse process state or execute a Tool.

## Unsaved Work And Background Execution

- Navigating away, selecting history, or starting a new conversation prompts when the draft contains unsaved changes.
- A `Running` process may continue in the backend after navigation.
- Completion or failure appears in notifications, My Workbench, and My Processes.
- Refresh and retry use idempotency keys and cannot repeat the same SAP write.
- Completed stage inputs are read-only. A change requires an explicit correction action and audit event rather than silently overwriting history.

## Frontend State Model

The route is the source of identity; server process state is the source of business truth; local UI state only controls presentation and unsaved edits.

```ts
type ProcureFlowWorkbenchView = {
  processId?: string;
  panel: "empty" | "draft" | "confirm" | "running" | "result" | "error";
  focusedMessageId?: string;
  draftEditMode: "view" | "editing";
  hasUnsavedChanges: boolean;
};
```

The frontend must not mark a stage complete by locally merging draft fields. Persisted stage input, readiness checks, confirmation version, execution result, and overall process status come from the Backend API.

## Backend Contract Implications

The implementation plan should define or extend APIs for:

- persisting stage draft changes with optimistic versioning;
- rerunning readiness checks after edits;
- creating a versioned confirmation preview;
- confirming the exact preview version;
- resuming one process with conversation messages and workbench state;
- listing tasks assigned to the current user;
- idempotent Tool execution and background status polling or streaming.

The API should return both `overallStatus` and `currentStageStatus`. A stage-level `Done` must not be presented as overall process completion.

## Error Handling

- Validation errors map to editable business fields and a concise AI explanation.
- Stale confirmation returns the user to the updated draft and explains what changed.
- SAP business errors keep the process in the current stage and do not commit.
- Network uncertainty shows `Result pending verification`; it must not invite blind retry until idempotency status is checked.
- Authorization failures never reveal configuration, credentials, or existence of inaccessible processes.
- Missing or deleted processes return a recoverable page with My Processes and My Workbench actions.

## Accessibility And Responsive Behavior

- Current stage and status use text in addition to color.
- Focus moves to the first invalid field after validation and to the confirmation heading when the panel opens.
- Confirmation is fully keyboard operable and cannot rely on hover-only help.
- On mobile, content order is conversation, current task summary, then business panel; the full stage timeline may collapse to a compact stepper.
- Unsaved-change dialogs and execution status updates are announced to assistive technology.

## Acceptance Scenarios

1. A first-time user starts a conversation, receives a PR draft, edits quantity, checks it, confirms it, and sees the result without leaving the workbench.
2. A required PO field is missing; PO cannot reach `Done`, and the UI focuses the missing supplier or commercial field.
3. A user opens a GR task from My Confirmations and lands on the same process with the confirmation panel open.
4. Editing GR quantity invalidates the old confirmation preview and requires a new check.
5. Confirming GR once cannot create a second material document after refresh or double-click.
6. A SAP business error remains in GR and provides a correction path.
7. A result appears in the right panel, and Continue initializes IV without route change.
8. A history item restores its messages, stage, draft, panel, and next action.
9. A login timeout returns to the same process after reauthentication.
10. Existing process, confirmation, and result URLs redirect to the canonical workbench without changing process state.
11. Business users do not see raw BAPI/RFC selectors, secret references, internal Tool names, or raw SAP XML.
12. Payment screens only provide proposal creation and status tracking.

## Migration Order

1. Add canonical process workbench route and URL-controlled panel state.
2. Separate overall process status from current stage status.
3. Persist stage drafts and version confirmation previews.
4. Point My Workbench, My Processes, My Confirmations, history, and notifications to the canonical route.
5. Move confirmation and result components into the workbench.
6. Add compatibility redirects for old routes.
7. Remove duplicate execution actions and technical fields from ordinary-user screens.
8. Verify browser refresh, back, login return, mobile layout, keyboard flow, and duplicate-submit protection.

## Success Criteria

- Ordinary users can complete the mock ProcureFlow path without navigating away from the canonical workbench.
- Every screen has one clear primary action and one clear return behavior.
- Required business data gates stage completion.
- High-impact confirmation is contextual, versioned, auditable, and idempotent.
- Refresh, history, notifications, and login recovery restore the same process context.
- Administrator and technical information remains outside the ordinary-user journey.
