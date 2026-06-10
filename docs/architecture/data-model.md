# SAP Agent Platform Data Model

## Summary

This document defines the target data model for the SAP Agent Platform. ProcureFlow is the first business-specific process model on top of this platform. The current scaffold keeps most process state in memory; the production-oriented version should persist process state, messages, SAP executions, and audit records in PostgreSQL through Prisma.

## Core Entities

| Entity | Purpose |
| --- | --- |
| `AgentProcess` | One business Agent process instance, identified by `agentKey`. |
| `AgentStage` | One agent-specific business stage using the shared status model. |
| `ProcureFlowProcess` | ProcureFlow-specific process subtype for procurement-to-payment. |
| `ProcureFlowStage` | ProcureFlow-specific stage in `PR`, `PO`, `GR`, `IV`, or `PAYMENT`. |
| `ProcessMessage` | User, Agent, system, and SAP-facing messages shown in the portal. |
| `ToolRun` | One Business Tool check or execution attempt. |
| `SapExecution` | One `/sap/bc/soap/rfc` call and normalized SAP `RETURN` result. |
| `AuditLog` | Human confirmation, state transition, permission decision, and SAP write evidence. |
| `UserSapMapping` | Mapping between company identity and SAP user or technical-user execution context. |
| `SapSystemConfig` | Displayable SAP system metadata and secret references for `/sap/bc/soap/rfc`. |
| `LlmProviderConfig` | Displayable internal LLM provider metadata and API key secret references. |
| `SystemHealthCheck` | Last SAP or LLM connection test status and diagnostic summary. |

## Model Rules

- Store deterministic state transitions separately from natural-language messages.
- Store `agentKey` on every process and tool run.
- Store SAP document numbers and normalized `RETURN` messages after every SAP execution.
- Store human confirmation records before high-risk write actions.
- Do not store raw credentials in process records.
- Store secret references for SAP and internal LLM providers, not raw passwords or API keys.
- Treat payment proposal and payment status as separate records from direct payment execution, which is out of scope for v1.

## Open Items

- Final Prisma schema.
- Company identity to SAP user mapping.
- SAP execution retention period.
- Audit log retention and masking policy.
- Final SAP system and internal LLM provider configuration schema.
