# Admin System Configuration Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize `/admin` into five horizontal management tabs while preserving all SAP, LLM, preflight, Phase 4, and security behavior.

**Architecture:** Define a small typed tab model in a focused frontend helper, test its order and responsibilities, then render the existing admin sections conditionally inside a semantic tab shell. Reuse the platform-capabilities tab styling pattern and route duplicate Tool IO work to `/admin/platform-capabilities`.

**Tech Stack:** Next.js 15, React, TypeScript, Vitest, CSS, lucide-react

---

### Task 1: Add the typed admin tab model

**Files:**
- Create: `apps/web/app/lib/admin-config-tabs.ts`
- Test: `apps/web/app/lib/admin-config-tabs.test.ts`

- [ ] Write a failing Vitest test asserting the five tab ids, labels, default tab, and platform Tool route.
- [ ] Run `npm run test -w @sap-agents/web -- app/lib/admin-config-tabs.test.ts` and confirm it fails because the helper does not exist.
- [ ] Implement the minimal typed tab metadata and exported default id.
- [ ] Re-run the focused test and confirm it passes.

### Task 2: Refactor the admin page into tab panels

**Files:**
- Modify: `apps/web/app/admin/page.tsx`

- [ ] Add `activeTab` state and semantic horizontal tab controls.
- [ ] Move overview, SAP, LLM, preflight, and Phase 4 sections into their approved panels without changing handler logic.
- [ ] Remove the duplicate Tool IO panel from `/admin` and add a route to the platform capabilities Business Tools area.
- [ ] Make the connection test action select the preflight tab so results are immediately visible.

### Task 3: Style and document the tabs

**Files:**
- Modify: `apps/web/app/portal.css`
- Modify: `docs/frontend/component-spec.md`
- Modify: `docs/frontend/routes-and-navigation.md`

- [ ] Reuse the existing warm enterprise tab language with independent mobile horizontal scrolling.
- [ ] Document the five system configuration tabs and the Tool IO ownership boundary.
- [ ] Run the focused web tests and TypeScript check.

### Task 4: Verify the complete experience

**Files:**
- Verify: `apps/web/app/admin/page.tsx`
- Verify: `apps/web/app/portal.css`

- [ ] Run `npm test`.
- [ ] Run `npm run typecheck`.
- [ ] Stop Next development mode, run `npm run build`, then restart API and Web services.
- [ ] Use Playwright to check all five tabs on desktop and the tab scroller on a 390px viewport.
- [ ] Confirm `/login`, `/admin`, and the API health endpoint return HTTP 200.
