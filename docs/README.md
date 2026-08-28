# SAP Agent Platform Documentation

This directory contains the project documentation for the SAP Agent Platform and its first business application, SAP ProcureFlow Agent.

## Start Here

- [Internal AI Pilot Brief](product/internal-ai-pilot-brief.md): 内部 AI 试点综合说明，覆盖业务价值、技术路线、SAP 集成、部署方式和实施路径。
- [采购到付款资料索引](product/procure-to-pay-materials-index.md): ProcureFlow 采购到付款功能的产品、Agent、SAP 集成、前端原型和验证样例资料入口。
- [Platform PRD](product/platform-prd.md): product goals, users, MVP scope, and platform success criteria.
- [ProcureFlow PRD](product/procure-flow-prd.md): procurement-to-payment user journey, AI responsibilities, and acceptance criteria.
- [Architecture Overview](architecture/overview.md): platform layers, runtime flow, and module boundaries.
- [Agent Runtime](platform/agent-runtime.md): shared runtime model for all SAP business agents.
- [Process Contract](platform/process-contract.md): unified `/agent-processes` API and process shape.
- [Memory Management](platform/memory-management.md): process, conversation, preference, domain, and audit memory rules.
- [Skill Registry](platform/skill-registry.md): reusable Agent capability package boundaries.
- [MCP Adapter](platform/mcp-adapter.md): MCP client/server safety boundary for platform integrations.
- [ProcureFlow Agent](agents/procure-flow.md): first business agent hosted by the platform.
- [SAP Business Tools](sap/business-tools.md): business tool boundary, risk policy, and SAP mapping principles.
- [Frontend Design System](frontend/design-system.md): visual style, interaction rules, and prototype references.

## Before Sprint 1

- [Roadmap](product/roadmap.md): prototype, Mock-first MVP, DEV/Sandbox integration, governance, and multi-Agent expansion.
- [Project Progress Swimlane](delivery/project-progress-swimlane.md): overall phase, workstream swimlane, completion standards, and update rules.
- [Development Plan](delivery/development-plan.md): recommended Sprint sequence and exit criteria.
- [Definition Of Done](delivery/definition-of-done.md): completion standard for platform, Agent, Tool, frontend, and release work.
- [ADR Index](delivery/adr/README.md): architecture decision records.
- [Agent Platform First ADR](delivery/adr/0001-agent-platform-first.md): why this is a platform with ProcureFlow as first app.
- [Unified Agent Process API ADR](delivery/adr/0002-unified-agent-process-api.md): why future Agents use `/agent-processes`.

## Development References

- [Data Model](architecture/data-model.md): target process, stage, message, audit, and SAP execution models.
- [Persistence Strategy](architecture/persistence.md): process, stage, message, SAP execution, audit, and idempotency persistence.
- [Tool Registry](platform/tool-registry.md): shared Business Tool lookup and naming boundary.
- [Memory Management](platform/memory-management.md): memory visibility, LLM-safe retrieval, redaction, retention, and deletion rules.
- [Skill Registry](platform/skill-registry.md): prompt/schema/eval capability package model.
- [MCP Adapter](platform/mcp-adapter.md): approved MCP surfaces and forbidden SAP access patterns.
- [Platform System Configuration](platform/sap-system-configuration.md): SAP system and internal LLM provider configuration with secret references.
- [Human Checkpoints](platform/human-checkpoints.md): shared confirmation model and default policy.
- [Audit Events](platform/audit-events.md): platform event categories and audit evidence.
- [Prompting Policy](agent/prompting.md): LLM responsibilities and forbidden decisions.
- [Agent Evaluation](agent/evaluation.md): eval categories and ProcureFlow minimum case set.
- [Agent Failure Modes](agent/failure-modes.md): expected handling for ambiguity, SAP errors, retries, and duplicate submissions.
- [Business Tool Contract](agent/tool-contract.md): check/execute, idempotency, retry, and error contract.
- [SOAP/RFC API Reference](sap/soap-rfc-api-ref.md): `/sap/bc/soap/rfc` article summary and interface reference.
- [SAP Integration Runbook](sap/integration-runbook.md): DEV/Sandbox setup and validation checklist.
- [Phase 4 Tool Validation Checklist](sap/phase4-tool-validation-checklist.md): ordered real SAP Business Tool smoke checklist, including admin-only `/sap-health`, `/sap-write-preflight`, `/sap-tool-smoke`, and `npm run phase4:completion:audit` closure validation.
- [SAP Landscape](integration/sap-landscape.md): S/4HANA 1709/2021 landscape recording template.
- [SAP Mock Strategy](integration/sap-mock-strategy.md): mock success, warning, error, timeout, and commit simulation rules.
- [Master Data Dependencies](integration/master-data.md): material, supplier, organization, tax, and payment-term dependencies.
- [Testing and Verification](testing/testing-and-verification.md): test commands, smoke tests, and QA expectations.

## Frontend Implementation

- [Component Spec](frontend/component-spec.md): Agent catalog, chat, stage bar, confirmation, result, and console components.
- [Routes and Navigation](frontend/routes-and-navigation.md): platform and ProcureFlow route model.
- [Accessibility](frontend/accessibility.md): keyboard, mobile, status, and confirmation usability rules.
- [Frontend Design System](frontend/design-system.md): visual style, interaction rules, and prototype references.

Phase 3 includes an admin governance route at `/admin/platform-capabilities` for Memory Management, Skill Registry, MCP Adapter, Agent Registry, and Business Tool boundary visibility. These capabilities are visible in the Web portal and should not remain documentation-only as the platform evolves.

## CI/CD And Deployment

- [CI/CD](devops/cicd.md): target pipeline checks and merge gates.
- [Environments](devops/environments.md): local, dev, sandbox, staging, and prod boundaries.
- [Deployment](devops/deployment.md): Web, API, database, Redis, SAP, container, and Kubernetes target model.
- [Docker Deployment](devops/docker-deployment.md): Dockerfiles, Docker Compose stack, environment variables, and local/DEV/Sandbox startup.
- [Rollback And Compensation](devops/rollback.md): software rollback and SAP business compensation.

## Governance And Operations

- [Permissions and Audit](security/permissions-and-audit.md): identity mapping, human confirmation, and audit constraints.
- [Roles and Access Control](security/roles-and-access-control.md): mock admin/user login, route access, and backend admin API role checks.
- [Audit and Compliance](security/audit-and-compliance.md): target compliance evidence and retention expectations.
- [Secrets Management](security/secrets-management.md): SAP, OpenAI, database, Redis, and CI secret handling.
- [Data Classification](security/data-classification.md): business, technical, SAP XML, and AI interaction data classes.
- [LLM Data Policy](security/llm-data-policy.md): model input/output, logging, retention, and forbidden decisions.
- [Operations Runbook](operations/operations-runbook.md): local runtime, environment variables, logs, and recovery.
- [Observability](operations/observability.md): logs, metrics, traces, dashboards, and alerts.
- [Incident Response](operations/incident-response.md): SAP, Agent, confirmation, and secret incident handling.
- [Support Playbook](operations/support-playbook.md): process-id and SAP RETURN based support flow.
- [Release Checklist](testing/release-checklist.md): pre-release validation checklist.

## Prototype Assets

Generated UI prototype images live in:

```text
frontend/prototypes/sap-agent-platform/
frontend/prototypes/procure-flow/
```

The primary interactive HTML prototype is:

```text
frontend/prototypes/sap-agent-platform/demo.html
```

Frontend video prototypes live in:

```text
frontend/videos/
```

They are design references only and are not runtime frontend assets.
