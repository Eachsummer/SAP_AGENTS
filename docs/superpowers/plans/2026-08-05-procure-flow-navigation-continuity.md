# ProcureFlow Navigation And Continuity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fragmented ProcureFlow journey with one canonical, refresh-safe workbench where one conversation maps to one process and drafts, confirmations, execution results, and next actions remain continuous.

**Architecture:** The backend is the source of truth for draft versions, readiness, confirmation previews, execution, and overall process status. Next.js exposes one canonical process route; lists, tasks, notifications, and legacy routes only restore that workbench. Existing Business Tool and SAP transport boundaries remain unchanged.

**Tech Stack:** TypeScript, Next.js 15, React 19, NestJS 11, Zod, Vitest, Prisma-compatible process store, Lucide React.

---

## File Map

- `packages/shared/src/index.ts`: overall status, versioned stage input, confirmation version, pending-task schema.
- `apps/api/src/procure-flow/procure-flow.state-machine.ts`: edit, check, confirm, execute, and overall status transitions.
- `apps/api/src/procure-flow/procure-flow.service.ts`: lifecycle orchestration.
- `apps/api/src/procure-flow/procure-flow.agent.ts`: guarded Business Tool execution.
- `apps/api/src/platform/processes/agent-processes.controller.ts`: draft, check, confirmation, and task endpoints.
- `apps/api/src/platform/processes/agent-processes.service.ts`: delegation and audit.
- `apps/web/app/lib/procure-flow-workbench-state.ts`: panel and primary-action derivation.
- `apps/web/app/agents/procure-flow/procure-flow-workbench-client.tsx`: canonical workbench.
- `apps/web/app/agents/procure-flow/processes/[id]/page.tsx`: canonical process route.
- `apps/web/app/tasks/page.tsx`: My Confirmations.
- `apps/web/app/components/procure-flow-widgets.tsx`: business panel modes.
- `apps/web/app/components/unsaved-changes-dialog.tsx`: save/discard/cancel guard.
- `apps/web/app/components/platform-shell.tsx`: role-aware navigation.
- Existing process, confirmation, and result pages: compatibility redirects.

Conversation messages linked to a process are stored in the existing process snapshot JSON. This keeps the first implementation atomic with process persistence and avoids a second database model before cross-Agent conversation storage is required. Messages sent before a ProcureFlow intent is recognized remain a local provisional conversation; once a process is created, the full conversation is attached to that process.

## Task 1: Add Versioned Process Contracts

**Files:**
- Modify: `packages/shared/src/index.ts`
- Test: `packages/shared/src/__tests__/schemas.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import { humanConfirmationSchema, procureFlowProcessSchema } from "../index";

describe("ProcureFlow continuity schemas", () => {
  it("separates process status from stage status", () => {
    const parsed = procureFlowProcessSchema.parse({
      id: "PF-1",
      agentKey: "procure-flow",
      agentDisplayName: "SAP ProcureFlow Agent",
      requester: { domainAccount: "corp\\procure.user" },
      overallStatus: "InProgress",
      currentStage: "GR",
      currentStatus: "Done",
      stages: {},
      context: {},
      auditLog: [],
      createdAt: "2026-08-05T00:00:00.000Z",
      updatedAt: "2026-08-05T00:00:00.000Z"
    });
    expect(parsed.overallStatus).toBe("InProgress");
  });

  it("requires a confirmation preview version", () => {
    expect(() => humanConfirmationSchema.parse({
      status: "pending",
      requiredReason: "库存影响",
      preview: { quantity: 5 }
    })).toThrow();
  });
});
```

- [ ] **Step 2: Verify the tests fail**

```bash
npm run test -w @sap-agents/shared
```

Expected: FAIL because `overallStatus` and `previewVersion` do not exist.

- [ ] **Step 3: Implement shared types**

Add:

```ts
export const agentOverallStatuses = [
  "Draft",
  "NeedsInput",
  "NeedsConfirmation",
  "InProgress",
  "Completed",
  "Error"
] as const;

export type AgentOverallStatus = (typeof agentOverallStatuses)[number];
```

Add `previewVersion: z.number().int().nonnegative()` to confirmation. Add these fields to generic and ProcureFlow stage schemas:

```ts
inputVersion: z.number().int().nonnegative(),
confirmedInputVersion: z.number().int().nonnegative().optional(),
executionKey: z.string().optional(),
```

Add `overallStatus: z.enum(agentOverallStatuses)` to process schemas. Add:

```ts
export const pendingProcessTaskSchema = z.object({
  processId: z.string(),
  agentKey: z.string(),
  title: z.string(),
  stage: z.string(),
  reason: z.string(),
  assignee: z.string(),
  updatedAt: z.string()
});

export type PendingProcessTask = z.infer<typeof pendingProcessTaskSchema>;
```

Add process-scoped conversation messages:

```ts
export const agentConversationMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "agent"]),
  text: z.string(),
  createdAt: z.string()
});

export type AgentConversationMessage = z.infer<typeof agentConversationMessageSchema>;
```

Both process schemas receive `conversationMessages: z.array(agentConversationMessageSchema).default([])`.

- [ ] **Step 4: Update fixtures and verify**

Every stage gets `inputVersion: 0`; confirmations get matching `previewVersion`; processes get accurate `overallStatus`.

```bash
npm run test -w @sap-agents/shared
npm run typecheck -w @sap-agents/shared
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/index.ts packages/shared/src/__tests__/schemas.test.ts
git commit -m "feat: version ProcureFlow drafts and overall status"
```

## Task 2: Separate Draft Review From Execution

**Files:**
- Modify: `apps/api/src/procure-flow/procure-flow.state-machine.ts`
- Modify: `apps/api/src/procure-flow/procure-flow.service.ts`
- Modify: `apps/api/src/procure-flow/procure-flow.agent.ts`
- Test: `apps/api/src/procure-flow/__tests__/procure-flow.state-machine.test.ts`
- Test: `apps/api/src/procure-flow/__tests__/procure-flow.state-machine.full.test.ts`

- [ ] **Step 1: Write failing lifecycle tests**

```ts
it("creates a complete PR as a reviewable draft", () => {
  const process = createInitialProcess({
    processId: "PF-DEV-1",
    domainAccount: "corp\\lin",
    message: "为物料 HT-1000 创建采购申请，数量 5，工厂 1000，交期 2026-06-15"
  });

  expect(process.currentStatus).toBe("Collecting");
  expect(process.overallStatus).toBe("Draft");
  expect(process.stages.PR?.sapResult).toBeNull();
});
```

Add a test that edits a waiting GR and expects `inputVersion` to increase, confirmation to become null, and status to return to `Collecting`.

- [ ] **Step 2: Verify failure**

```bash
npm run test -w @sap-agents/api -- procure-flow.state-machine
```

Expected: FAIL because creation currently executes ready PR/PO input.

- [ ] **Step 3: Implement draft editing**

Export `editProcureFlowStage`:

```ts
export function editProcureFlowStage(
  process: ProcureFlowProcess,
  patch: Record<string, unknown>
): ProcureFlowProcess {
  const current = requireCurrentStage(process);
  const input = { ...current.input, ...patch };
  return updateStage(process, {
    ...current,
    status: "Collecting",
    input,
    inputVersion: current.inputVersion + 1,
    confirmedInputVersion: undefined,
    missingFields: getMissingFields(process.currentStage, input),
    validation: null,
    confirmation: null,
    sapResult: null,
    executionKey: undefined
  }, "Draft");
}
```

Add the helper used above:

```ts
function requireCurrentStage(process: ProcureFlowProcess): ProcureFlowStage {
  const stage = process.stages[process.currentStage];
  if (!stage) throw new Error(`Missing current stage: ${process.currentStage}`);
  return stage;
}
```

- [ ] **Step 4: Implement readiness checking**

Export `checkProcureFlowStage`. Missing fields return `Collecting / NeedsInput`. Ready GR, IV, and Payment return `WaitingUser / NeedsConfirmation` with a pending confirmation whose `previewVersion` equals `inputVersion`. Ready PR and PO return `Running / InProgress` with an execution key formed from process id, stage, and input version.

- [ ] **Step 5: Make process creation draft-only**

`createInitialProcess` extracts fields but returns `Collecting` and `overallStatus: "Draft"`. `ProcureFlowService.create()` saves without calling `runSelectedTool`.

- [ ] **Step 6: Guard confirmation and Tool execution**

Require a pending confirmation and exact preview/input version equality. Set `confirmedInputVersion` on confirmation. `runSelectedTool` executes only a `Running` stage and requires confirmed version equality for GR, IV, and Payment.

- [ ] **Step 7: Add service methods**

```ts
async editStage(id: string, patch: Record<string, unknown>, expectedVersion: number) {
  const process = await this.get(id);
  const current = process.stages[process.currentStage];
  if (!current || current.inputVersion !== expectedVersion) {
    throw new BadRequestException("Stage draft version conflict");
  }
  return this.processStore.save(editProcureFlowStage(process, patch));
}

async check(id: string) {
  const checked = checkProcureFlowStage(await this.get(id));
  const result = checked.currentStatus === "Running"
    ? await this.agent.runSelectedTool(checked)
    : checked;
  return this.processStore.save(result);
}
```

- [ ] **Step 8: Verify and commit**

```bash
npm run test -w @sap-agents/api -- procure-flow.state-machine
npm run typecheck -w @sap-agents/api
git add apps/api/src/procure-flow packages/shared/src/index.ts
git commit -m "feat: separate ProcureFlow draft review from execution"
```

Expected: PASS; process creation creates no SAP document.

## Task 3: Add Draft, Check, Task, And Idempotent Confirmation APIs

**Files:**
- Modify: `apps/api/src/platform/processes/agent-processes.controller.ts`
- Modify: `apps/api/src/platform/processes/agent-processes.service.ts`
- Test: `apps/api/src/platform/processes/__tests__/agent-processes.controller.test.ts`

- [ ] **Step 1: Write failing controller tests**

Test stage input PATCH, check, pending-task listing, process conversation read/append, stale confirmation rejection, and duplicate confirmation with the same idempotency key. A duplicate must return the existing result without a second Tool invocation. Appending the same message id twice must preserve one message.

- [ ] **Step 2: Verify failure**

```bash
npm run test -w @sap-agents/api -- agent-processes.controller
```

Expected: FAIL because the endpoints are absent.

- [ ] **Step 3: Add endpoints**

```ts
@Patch(":id/stages/:stage/input")
updateStageInput(
  @Param("id") id: string,
  @Param("stage") stage: string,
  @Body() body: {
    fields: Record<string, unknown>;
    updatedBy: string;
    expectedVersion: number;
  }
) {
  return this.processes.updateStageInput(id, stage, body);
}

@Post(":id/check")
check(@Param("id") id: string) {
  return this.processes.check(id);
}

@Get("tasks/pending")
listTasks(@Query("assignee") assignee: string) {
  return this.processes.listPendingTasks(assignee);
}
```

Register `tasks/pending` before `@Get(":id")`. Extend confirmation input with `previewVersion` and `idempotencyKey`.

Add process conversation endpoints:

```ts
@Get(":id/conversation")
getConversation(@Param("id") id: string) {
  return this.processes.getConversation(id);
}

@Post(":id/messages")
appendMessage(
  @Param("id") id: string,
  @Body() body: AgentConversationMessage
) {
  return this.processes.appendMessage(id, body);
}
```

- [ ] **Step 4: Implement validation and audit**

Reject stage mismatch, version conflict, stale confirmation, and one idempotency key reused for different input. Audit actor, stage, input version, action, and idempotency key without logging full drafts or secrets. Pending tasks only include `NeedsConfirmation` processes assigned to the account. Appending a message loads the process, rejects a duplicate message id, appends the message, updates `updatedAt`, and saves through `AgentProcessStore`.

- [ ] **Step 5: Verify and commit**

```bash
npm run test -w @sap-agents/api -- agent-processes.controller
npm run test -w @sap-agents/api
git add apps/api/src/platform/processes apps/api/src/procure-flow packages/shared/src/index.ts
git commit -m "feat: add ProcureFlow draft and task APIs"
```

Expected: PASS.

## Task 4: Add Deterministic Workbench State

**Files:**
- Create: `apps/web/app/lib/procure-flow-workbench-state.ts`
- Test: `apps/web/app/lib/procure-flow-workbench-state.test.ts`
- Modify: `apps/web/app/lib/platform-api.ts`

- [ ] **Step 1: Write failing tests**

```ts
it("opens confirmation for WaitingUser", () => {
  expect(deriveWorkbenchPanel({ ...seedProcess, currentStatus: "WaitingUser" })).toBe("confirm");
});

it("does not confuse stage Done with process completion", () => {
  const process = {
    ...seedProcess,
    currentStatus: "Done" as const,
    overallStatus: "InProgress" as const
  };
  expect(deriveWorkbenchPanel(process)).toBe("result");
  expect(getPrimaryAction(process).label).toBe("继续下一阶段");
});
```

Add a Payment test expecting `查看付款建议状态` and no direct-payment wording.

- [ ] **Step 2: Verify failure**

```bash
npm run test -w @sap-agents/web -- procure-flow-workbench-state
```

Expected: FAIL because the helper does not exist.

- [ ] **Step 3: Implement panel derivation**

```ts
export type WorkbenchPanel =
  | "empty"
  | "draft"
  | "confirm"
  | "running"
  | "result"
  | "error";

export function deriveWorkbenchPanel(process: ProcureFlowProcess | null): WorkbenchPanel {
  if (!process) return "empty";
  if (process.currentStatus === "WaitingUser") return "confirm";
  if (process.currentStatus === "Running") return "running";
  if (process.currentStatus === "Done") return "result";
  if (process.currentStatus === "Error") return "error";
  return "draft";
}
```

`getPrimaryAction` maps states to one command: 完成草稿, 检查业务信息, 审阅并确认, 继续下一阶段, 修正并重试, or 查看付款建议状态.

- [ ] **Step 4: Add API methods**

Add `updateStageInput`, `checkProcess`, and `listPendingTasks`. Update `confirmProcess` to send preview version and idempotency key. Use the authenticated session account rather than a hard-coded demo account.

- [ ] **Step 5: Verify and commit**

```bash
npm run test -w @sap-agents/web -- procure-flow-workbench-state
npm run typecheck -w @sap-agents/web
git add apps/web/app/lib packages/shared/src/index.ts
git commit -m "feat: add canonical workbench state helpers"
```

Expected: PASS.

## Task 5: Build The Canonical Workbench

**Files:**
- Create: `apps/web/app/agents/procure-flow/procure-flow-workbench-client.tsx`
- Modify: `apps/web/app/agents/procure-flow/page.tsx`
- Create: `apps/web/app/agents/procure-flow/processes/[id]/page.tsx`
- Modify: `apps/web/app/components/procure-flow-widgets.tsx`
- Modify: `apps/web/app/lib/procure-flow-data.ts`
- Test: `apps/web/app/lib/procure-flow-data.test.ts`

- [ ] **Step 1: Add failing presentation tests**

Assert that local draft edits only affect display data and never create SAP results, change business status, or manufacture confirmation previews.

- [ ] **Step 2: Extract one workbench client**

```tsx
export function ProcureFlowWorkbenchClient({
  initialProcessId
}: {
  initialProcessId?: string;
}) {
  // Existing handlers move here and load the requested process when supplied.
}
```

The empty route renders the component without id. The canonical route at `/agents/procure-flow/processes/[id]` passes the id.

- [ ] **Step 3: Stop chat from executing**

After process creation, call `router.replace` with the canonical process URL and display the generated draft. The send handler does not advance, confirm, or execute.

- [ ] **Step 4: Use one primary-action dispatcher**

```ts
async function runPrimaryAction() {
  if (!activeProcess) return;
  const action = getPrimaryAction(activeProcess);
  if (action.id === "complete-draft" || action.id === "check") await runCheck();
  if (action.id === "confirm") setPanel("confirm");
  if (action.id === "advance") await runAdvance();
  if (action.id === "retry") setPanel("draft");
}
```

Remove duplicate parsing, advancing, and standalone result buttons.

- [ ] **Step 5: Render right-panel modes**

```tsx
<BusinessStagePanel
  panel={panel}
  process={activeProcess}
  draft={draft}
  busy={busy}
  onEdit={beginEdit}
  onSave={saveDraft}
  onConfirm={confirmCurrentPreview}
  onContinue={runAdvance}
/>
```

Ordinary users see business fields, impact, document number, translated result, and next action. Technical identifiers remain collapsed and role-restricted.

- [ ] **Step 6: Verify and commit**

```bash
npm run test -w @sap-agents/web
npm run typecheck -w @sap-agents/web
git add apps/web/app/agents/procure-flow apps/web/app/components/procure-flow-widgets.tsx apps/web/app/lib/procure-flow-data*
git commit -m "feat: make ProcureFlow a continuous workbench"
```

Expected: PASS.

## Task 6: Restore Conversation And Unsaved Draft Context

**Files:**
- Modify: `apps/web/app/lib/procure-flow-chat-sessions.ts`
- Test: `apps/web/app/lib/procure-flow-chat-sessions.test.ts`
- Create: `apps/web/app/components/unsaved-changes-dialog.tsx`
- Modify: `apps/web/app/agents/procure-flow/procure-flow-workbench-client.tsx`

- [ ] **Step 1: Write failing restoration tests**

Test that one conversation cannot be rebound to a second process and that stage Done with overall InProgress is grouped under 处理中 rather than 已完成.

- [ ] **Step 2: Add stable metadata**

Add `lastFocusedMessageId`. After process creation, persist current messages through `POST /agent-processes/:id/messages`; subsequent user and AI messages use the same endpoint. History selection routes to the canonical process URL, fetches `GET /agent-processes/:id/conversation`, and treats backend messages as authoritative.

- [ ] **Step 3: Add an accessible unsaved dialog**

```tsx
type UnsavedChangesDialogProps = {
  open: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
};
```

Use it before new conversation, history selection, and internal navigation. Add `beforeunload` only while unsaved changes exist. Saving awaits backend PATCH.

- [ ] **Step 4: Restore panel and focus**

On route load: fetch process, locate its conversation, validate the query-string panel, otherwise derive from process state, and focus the referenced message or panel heading.

- [ ] **Step 5: Verify and commit**

```bash
npm run test -w @sap-agents/web -- procure-flow-chat-sessions
npm run typecheck -w @sap-agents/web
git add apps/web/app/lib/procure-flow-chat-sessions* apps/web/app/components/unsaved-changes-dialog.tsx apps/web/app/agents/procure-flow/procure-flow-workbench-client.tsx
git commit -m "feat: restore ProcureFlow conversation context"
```

Expected: PASS.

## Task 7: Simplify Navigation And Add My Confirmations

**Files:**
- Modify: `apps/web/app/components/platform-shell.tsx`
- Modify: `apps/web/app/page.tsx`
- Modify: `apps/web/app/processes/page.tsx`
- Create: `apps/web/app/tasks/page.tsx`
- Modify: `apps/web/middleware.ts`

- [ ] **Step 1: Define role-aware navigation**

```ts
const businessNavigation = [
  { href: "/", label: "我的工作台" },
  { href: "/agents/procure-flow", label: "采购助手" },
  { href: "/processes", label: "我的流程" },
  { href: "/tasks", label: "待我确认" }
] as const;
```

Administrators receive one additional 管理中心 entry. Remove separate top-level system configuration and platform capability entries.

- [ ] **Step 2: Make home task-first**

The first viewport contains new request, needs my confirmation, in progress, exceptions, and recent processes. Hide future Agent cards and SAP/LLM/database status from ordinary users.

- [ ] **Step 3: Make My Processes resume-only**

Rows show a human title, secondary process id, overall status, current stage, next action, and last update. Remove SAP/LLM columns. Every row opens the canonical workbench.

- [ ] **Step 4: Add My Confirmations**

Fetch tasks for the session account. Each item opens the canonical URL with `panel=confirm`.

- [ ] **Step 5: Connect notifications**

The bell links to `/tasks` and displays the real pending count instead of hard-coded `6`.

- [ ] **Step 6: Verify and commit**

```bash
npm run test -w @sap-agents/web
npm run typecheck -w @sap-agents/web
git add apps/web/app/components/platform-shell.tsx apps/web/app/page.tsx apps/web/app/processes/page.tsx apps/web/app/tasks/page.tsx apps/web/middleware.ts
git commit -m "feat: simplify business user navigation"
```

Expected: ordinary users access business routes but not administrator routes.

## Task 8: Redirect Legacy Routes Without Side Effects

**Files:**
- Modify: `apps/web/app/processes/[id]/page.tsx`
- Modify: `apps/web/app/processes/[id]/confirm/page.tsx`
- Modify: `apps/web/app/sap-results/[id]/page.tsx`

- [ ] **Step 1: Redirect process detail**

```tsx
import { redirect } from "next/navigation";

export default async function LegacyProcessPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect("/agents/procure-flow/processes/" + encodeURIComponent(id));
}
```

- [ ] **Step 2: Redirect confirmation and result**

Confirmation appends `?panel=confirm`. Result appends `?panel=result`. Redirect pages never fetch, confirm, advance, or execute.

- [ ] **Step 3: Build and commit**

```bash
npm run build -w @sap-agents/web
git add apps/web/app/processes apps/web/app/sap-results
git commit -m "refactor: redirect legacy ProcureFlow routes"
```

Expected: build succeeds and legacy paths remain valid redirects.

## Task 9: Polish Business Language, Accessibility, And Mobile

**Files:**
- Modify: `apps/web/app/components/procure-flow-widgets.tsx`
- Modify: `apps/web/app/agents/procure-flow/procure-flow-workbench-client.tsx`
- Modify: `apps/web/app/portal.css`

- [ ] **Step 1: Replace internal status language**

```ts
const stageStatusLabel = {
  Collecting: "待补充",
  Checking: "校验中",
  WaitingUser: "待我确认",
  Running: "处理中",
  Done: "本阶段完成",
  Error: "需要处理"
} as const;
```

Do not render agent key, internal API path, Tool name, model name, secret reference, raw RETURN code, or ISO timestamp to ordinary users.

- [ ] **Step 2: Add focus and live status**

Focus the first invalid field after validation and the confirmation heading when opened. Use `aria-live="polite"` for execution and result updates. Keep status text in addition to color.

- [ ] **Step 3: Implement mobile order**

At 390px: AI conversation, current task with compact stepper, then business panel. Keep the composer visible within the conversation section and eliminate horizontal overflow.

- [ ] **Step 4: Browser QA and commit**

Verify `/`, new ProcureFlow, canonical process, tasks, processes, and all legacy redirects at desktop and mobile widths.

```bash
git add apps/web/app/components/procure-flow-widgets.tsx apps/web/app/agents/procure-flow apps/web/app/portal.css
git commit -m "fix: polish ProcureFlow business continuity"
```

## Task 10: Update Documentation And Verify Release

**Files:**
- Modify: `docs/frontend/routes-and-navigation.md`
- Modify: `docs/frontend/component-spec.md`
- Modify: `docs/product/procure-flow-prd.md`
- Modify: `docs/delivery/development-plan.md`

- [ ] **Step 1: Update contracts**

Document the canonical process route, `/tasks`, redirects, URL panel state, one conversation per process, one primary action, required-field gates, and confirmation invalidation.

- [ ] **Step 2: Update progress**

Record this as a Phase 3 process-integrity and UX completion gate before real Phase 4 SAP write validation. Do not claim production readiness.

- [ ] **Step 3: Run full verification**

Stop the Next.js dev server before build to avoid `.next` collision, then:

```bash
npm test
npm run typecheck
npm run build
```

Expected: all commands exit 0.

- [ ] **Step 4: Restart and smoke-test**

```bash
npm run dev:api
npm run dev
```

Verify new request through GR confirmation and result, refresh restoration, and side-effect-free redirects. Leave Web and API running afterward.

- [ ] **Step 5: Commit docs**

```bash
git add docs/frontend/routes-and-navigation.md docs/frontend/component-spec.md docs/product/procure-flow-prd.md docs/delivery/development-plan.md
git commit -m "docs: align ProcureFlow continuity requirements"
```

## Final Acceptance Checklist

- [ ] Creating a process returns a reviewable draft and creates no SAP document.
- [ ] Missing required PR or PO fields prevent stage completion.
- [ ] Overall process status is separate from current stage status.
- [ ] One conversation restores exactly one process.
- [ ] Draft edits persist and invalidate stale confirmation previews.
- [ ] GR, IV, and Payment proposal confirmations remain in the workbench.
- [ ] Confirmation and execution resist double-click, refresh, and retry.
- [ ] Results appear in context and offer one next action.
- [ ] Workbench, process list, tasks, notifications, and history restore the canonical route.
- [ ] Legacy routes redirect without executing actions.
- [ ] Ordinary-user pages hide platform internals and secrets.
- [ ] Payment remains proposal/status only.
- [ ] Desktop and mobile QA pass.
- [ ] `npm test`, `npm run typecheck`, and `npm run build` pass.
