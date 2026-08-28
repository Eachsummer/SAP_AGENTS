# Routes And Navigation

## Summary

The Web portal should expose SAP Agent Platform first, then let users enter ProcureFlow and future business agents through shared platform navigation.

## Target Routes

```text
/
/agents/procure-flow
/agents
/agent-processes
/agent-processes/:id
/agent-processes/:id/confirm
/sap-results/:id
/admin        # system configuration center
/admin/sap-systems
/admin/sap-systems/:id
/admin/llm-providers
/admin/llm-providers/:id
/admin/platform-capabilities
/admin/platform-capabilities/skills
/admin/platform-capabilities/mcp
/admin/platform-capabilities/memory
```

## Compatibility Routes

ProcureFlow convenience routes may remain during v1:

```text
/processes
/processes/:id
/processes/:id/confirm
```

Future new Agents should use the platform route model instead of adding unrelated process entrypoints.

## Navigation Rules

- Platform workbench is the default landing experience.
- Platform workbench does not contain the business Agent chat panel or ProcureFlow stage execution controls.
- Agent catalog opens business Agent detail or start flow.
- AI conversation belongs to the selected business Agent page, currently `/agents/procure-flow`.
- Unified process list opens process detail.
- Confirmation page must show enough context to decide safely.
- Result page links back to process detail and next action.
- Admin routes are restricted to platform administrators, SAP Basis, IT operations, and security owners.
- Business users see only SAP/LLM connection summaries, not raw configuration secrets.
- Skill Registry, MCP Adapter, and Memory Policy governance belongs in admin routes, not in the business user workbench.
- Platform capability pages are read-only in the first Phase 3 implementation and must not execute SAP Tools or expose raw BAPI/RFC selectors.

## Refresh Behavior

After persistence is implemented:

- process detail reloads from API by id
- confirmation page reloads latest risk and preview data
- result page reloads SAP execution summary
- stale confirmation previews are invalidated after user edits

## Payment Navigation

Payment screens must use proposal/status language. They must not offer direct real payment execution in MVP.

## Admin Configuration Navigation

Admin navigation includes:

- platform configuration center at `/admin`
- horizontal configuration tabs: overview, SAP systems, LLM services, connection/preflight, and Phase 4 acceptance
- SAP environment cards for DEV 300, TEST 600, and PROD 800
- active SAP environment switcher
- SAP system detail
- SAP connection test result
- SAP system audit
- OpenAI-compatible and Anthropic-compatible LLM provider cards
- active LLM provider/model switcher
- internal LLM provider detail
- LLM provider test result
- LLM provider audit
- Agent Runtime governance at `/admin/platform-capabilities`
- Agent Registry visibility
- Skill Registry visibility with allowed business tools
- Memory Policy visibility and LLM visibility classes
- MCP Adapter visibility with safe exposed tool summaries
- Business Tool boundary visibility
- Business Tool input/output testing is managed here rather than duplicated under `/admin`

SAP and LLM credential values are never shown in plaintext. The UI displays only credential status, secret provider, secret reference, last health check, and owner team.

Platform capability pages also must not show prompt bodies, raw SAP XML, arbitrary BAPI/RFC selectors, raw MCP credentials, SAP passwords, LLM API keys, tokens, or Authorization headers.
