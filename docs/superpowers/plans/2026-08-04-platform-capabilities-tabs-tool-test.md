# Platform Capabilities Tabs And Tool Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat platform capabilities layout with horizontal governance tabs and provide a per-Tool parameter editor with isolated mock IO results.

**Architecture:** Keep the existing administrator-only APIs and safety boundary. Add pure frontend helpers for tab metadata, JSON parsing, and per-Tool draft state; render one capability section at a time and use the existing `/sap-tool-io-test` endpoint for deterministic mock execution.

**Tech Stack:** Next.js App Router, React, TypeScript, Lucide React, Vitest, existing portal CSS.

---

### Task 1: Tool test view model

**Files:**
- Modify: `apps/web/app/lib/platform-tool-io-view.ts`
- Test: `apps/web/app/lib/platform-tool-io-view.test.ts`

- [ ] Write failing tests for safe JSON formatting, parsing, and isolated result summaries.
- [ ] Run `npx vitest run app/lib/platform-tool-io-view.test.ts` from `apps/web` and confirm failure.
- [ ] Implement pure helpers that reject non-object JSON and preserve existing sensitive-field filtering.
- [ ] Re-run the focused test and confirm it passes.

### Task 2: Horizontal tabs and Tool workbench

**Files:**
- Modify: `apps/web/app/admin/platform-capabilities/page.tsx`
- Modify: `apps/web/app/portal.css`

- [ ] Add an accessible horizontal `tablist` for Agent, Skill, Memory, MCP, and Business Tools.
- [ ] Render only the active tab panel, defaulting to Business Tools.
- [ ] Replace per-row test buttons with a Tool selector list, parameter editor, execute button, validation summary, business result, RETURN messages, and collapsed-safe execution metadata.
- [ ] Preserve results and draft input independently by Tool name.
- [ ] Add desktop master-detail and mobile stacked responsive styles with visible focus states and 44px controls.

### Task 3: Documentation and verification

**Files:**
- Modify: `docs/frontend/component-spec.md`

- [ ] Document horizontal governance tabs and the mock-only Tool workbench boundary.
- [ ] Run `npm test`, `npm run typecheck`, and `npm run build` after stopping Next dev.
- [ ] Restart Web/API and use Playwright to log in as administrator, switch tabs, edit one Tool input, execute it, and verify the isolated response.
