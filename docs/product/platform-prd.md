# SAP Agent Platform PRD

## Summary

SAP Agent Platform is an internal enterprise platform for building fixed-scope SAP business agents. It provides one AI Web Portal, one backend process runtime, shared human checkpoints, audit records, and SAP Business Tool boundaries. ProcureFlow is the first business agent on the platform.

The first version is for local, DEV, and Sandbox validation. It must not be described as a production payment automation system.

## Target Users

- Business requesters who want to start SAP work through natural language and review structured drafts.
- Procurement, finance, warehouse, and master-data operators who need controlled AI assistance.
- SAP process owners who need traceable automation rather than black-box chat.
- Developers building future SAP agents with shared platform contracts.

## Product Goals

- Provide one user-facing entry for multiple SAP business agents.
- Convert natural language into structured SAP process drafts.
- Keep high-risk actions behind explicit human confirmation.
- Standardize process state, audit evidence, SAP execution summaries, and Tool invocation.
- Let future agents reuse `/agent-processes`, Agent definitions, Tool Registry, human checkpoints, and audit events.

## MVP Scope

In scope:

- Platform workbench with Agent catalog, unified process list, pending confirmations, and SAP connection status.
- Unified API target: `/agent-processes` with `agentKey`.
- ProcureFlow as the first complete business agent.
- Mock-first execution for PR, PO, GR, IV, and Payment proposal/status.
- DEV/Sandbox-only SAP integration path through `/sap/bc/soap/rfc`.
- Platform system configuration for SAP systems and internal LLM providers using secret references.
- Platform Memory Management for process, conversation, user preference, domain knowledge, and audit memory.
- Agent Skill Registry for reusable prompt, schema, eval, and allowed-tool capability packages.
- MCP Adapter boundary for approved enterprise AI integrations without exposing raw BAPI/RFC access.
- Audit records for user input, Agent decisions, human confirmations, Tool checks, Tool execution, and SAP `RETURN`.

Out of scope for MVP:

- OA/BPM workflow engine integration.
- Generic SAP TCode launcher.
- Direct automatic payment execution.
- Production SAP write access without a separate security and release approval.
- Fully autonomous policy decisions by LLM prompts.

## Core Capabilities

### Agent Catalog

The platform shows available SAP business agents. ProcureFlow is active. Inventory, Sales Order, Finance, and Master Data can appear as future entries only if they are clearly marked as not yet implemented.

### Unified Process Runtime

Every process has:

- `agentKey`
- process id
- requester
- current stage
- current status
- messages
- draft business data
- risk and confirmation state
- SAP execution summaries
- audit event references

### Human Checkpoints

The platform owns confirmation records. Business agents define which stages are high-risk. GR, IV, and Payment proposal are high-risk by default for ProcureFlow.

### SAP Business Tool Boundary

Agents call Business Tools by business action name. They never call raw BAPI/RFC names and never build SOAP/XML.

### Memory Management

The platform manages memory as classified context:

- Process Memory for resumable process state.
- Conversation Memory for sanitized dialogue summaries.
- User Preference Memory for permission-filtered defaults.
- Domain Knowledge Memory for curated SAP/process guidance.
- Audit Memory for evidence and support.

Memory must not be used as an approval engine, SAP authorization engine, payment execution decision source, or commit decision source. Only memory explicitly classified as LLM-safe may be retrieved for prompt context.

### Agent Skill Registry

The platform provides a Skill Registry for reusable Agent capabilities. A Skill can contain prompt references, schema references, examples, eval cases, and allowed Business Tool names.

Skills are not Business Tools. They must not execute SAP actions, build SOAP/XML, or list arbitrary BAPI/RFC selectors.

### MCP Adapter

The platform may support MCP as an integration protocol for approved enterprise AI clients or external tools.

MCP must preserve the platform boundary:

- expose only approved Business Tools and safe platform query summaries
- never expose raw SAP credentials or LLM API keys
- never expose arbitrary BAPI/RFC selection
- never bypass human confirmation, audit, or SAP commit rules

### System Configuration

The platform provides administrator-facing configuration for SAP systems and internal LLM providers.

SAP system configuration includes environment, system key, host/base URL, client, `/sap/bc/soap/rfc` path, write policy, payment boundary, BAPI/RFC whitelist, health check status, and credential reference.

Internal LLM configuration includes provider key, endpoint/base URL, model name, allowed use cases, data policy, health check status, and API key reference.

The frontend must not display raw SAP passwords, tokens, certificates, internal LLM API keys, bearer tokens, or client secrets. It may display secret status and secret reference metadata.

## Success Criteria

- A user can start a ProcureFlow process from natural language.
- The platform can show the process in a unified process list.
- Missing required fields trigger follow-up questions.
- Low-risk PR/PO mock paths can progress with controlled automation.
- GR/IV/Payment proposal require confirmation by default.
- Tool execution results are visible as business summaries and normalized SAP `RETURN` messages.
- A process can be resumed after refresh once persistence is enabled.
- Platform administrators can review SAP and internal LLM connection status without exposing raw secrets.
- Platform developers can register Memory, Skill, and MCP capabilities without weakening SAP Business Tool boundaries.

## Non-Goals

- Replace SAP GUI for expert users.
- Execute arbitrary SAP function modules.
- Expose raw BAPI/RFC selectors through MCP or UI controls.
- Hide SAP errors from operators.
- Treat AI output as an approval or authorization decision.
