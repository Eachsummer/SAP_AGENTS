# Internal AI Pilot Brief Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh the internal AI pilot brief and replace prototype imagery with current, sanitized product screenshots.

**Architecture:** Capture the running Next.js product through ordinary-user and administrator roles, save stable documentation assets, then rewrite the brief around current capability, current Phase 4 status, and explicit production boundaries. Validate links, sensitive content, Mermaid blocks, tests, and running services.

**Tech Stack:** Markdown, Mermaid, Next.js UI, Playwright CLI, shell validation.

---

### Task 1: Capture current product screenshots

**Files:**
- Create: `docs/product/assets/internal-ai-pilot/*.png`

- [ ] Log in as the ordinary user and capture login, workbench, ProcureFlow, and process pages at desktop resolution.
- [ ] Log in as the administrator and capture system configuration and platform capability governance pages.
- [ ] Confirm screenshots contain no plaintext secret, token, Authorization header, or raw SAP XML.

### Task 2: Rewrite the pilot brief

**Files:**
- Modify: `docs/product/internal-ai-pilot-brief.md`

- [ ] Replace prototype image references with current screenshot references.
- [ ] Update business value, delivered capability, technical architecture, SAP integration, deployment, and implementation progress.
- [ ] State that Phase 3 is complete and Phase 4 is active but not complete.
- [ ] Separate delivered capability from target evolution and retain production/payment safety boundaries.

### Task 3: Verify the documentation artifact

**Files:**
- Verify: `docs/product/internal-ai-pilot-brief.md`
- Verify: `docs/product/assets/internal-ai-pilot/*.png`

- [ ] Validate all image paths and Mermaid fences.
- [ ] Scan the brief and screenshots workflow for secret or production-readiness overclaims.
- [ ] Run `npm test`, `npm run typecheck`, and `npm run build`.
- [ ] Restart Web/API and verify `http://localhost:3000` and `http://localhost:4000/platform-auth/users`.
