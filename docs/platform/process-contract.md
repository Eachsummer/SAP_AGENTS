# Agent Process Contract

## Summary

All SAP business agents should use the shared platform process shape. The platform process contract lets the Web portal display different SAP agents through one workflow model.

## Unified API

```text
POST /agent-processes
GET /agent-processes
GET /agent-processes/:id
POST /agent-processes/:id/advance
POST /agent-processes/:id/confirm
```

Create input:

```ts
type CreateAgentProcessInput = {
  agentKey: string;
  message: string;
  requester?: {
    domainAccount?: string;
    sapUser?: string;
  };
  initialStage?: string;
};
```

## Platform Configuration API

Phase 3 frontend configuration pages use an admin-safe summary API:

```text
GET  /platform-config
POST /platform-config/test-connections
```

`GET /platform-config` returns:

- current SAP system summary
- current internal LLM provider summary
- mock mode and policy flags
- secret references such as `credentialRef` and `apiKeyRef`

It must not return raw SAP passwords, LLM API keys, bearer tokens, authorization headers, private keys, or certificate bodies.

`POST /platform-config/test-connections` currently returns mock health summaries only. It does not call real SAP or real LLM credentials in Phase 3.

## Platform Capabilities API

Phase 3 provides an admin-safe governance summary for platform capabilities:

```text
GET /platform-capabilities
GET /platform-capabilities/skills
GET /platform-capabilities/mcp
GET /platform-capabilities/memory-policy
```

The frontend route target is `/admin/platform-capabilities`. The frontend may fall back to seed data if the API is unavailable.

Capability responses should include:

- registered Agent summaries
- registered Skill summaries and allowed business tool names
- Memory categories and LLM visibility classes
- MCP client/server adapter status and safe exposed tool descriptors
- Business Tool boundary summaries

Capability responses must not include prompt bodies, raw SAP passwords, LLM API keys, bearer tokens, Authorization headers, raw SAP XML, raw `/sap/bc/soap/rfc` invocation controls, or arbitrary BAPI/RFC selectors.

These APIs are governance summaries. They must not execute SAP Tools, call MCP tools, or modify active SAP/LLM configuration.

## SAP Tool Smoke API

Phase 4 adds an administrator-only endpoint for controlled DEV/Sandbox Business Tool smoke checks:

```text
GET  /sap-tool-io-test/options
POST /sap-tool-io-test
GET  /sap-phase4-readiness
POST /sap-phase4-evidence/import
POST /sap-phase4-evidence/import-batch
GET  /sap-phase4-handoff-report
GET  /sap-phase4-handoff-report/markdown
POST /sap-tool-smoke
```

`/sap-tool-io-test` is the safest per-Tool input/output testing surface. It covers every ProcureFlow SAP Business Tool and always runs in mock IO mode:

- no real SAP call
- no commit
- no production write
- no raw BAPI/RFC selector
- returns `check`, `executed`, normalized mock result, and sanitized execution metadata

Use this endpoint to test each Tool's business input shape, missing-field behavior, confirmation requirement, and output contract before running DEV/Sandbox smoke.

`GET /sap-phase4-readiness` returns the administrator-safe Phase 4 evidence summary. It groups every first-version Business Tool by required evidence type:

- `read-smoke`
- `simulation-smoke`
- `write-validation`

The summary includes completion state, latest evidence id when available, blockers, and next action. It must not expose raw BAPI/RFC names, raw SOAP/XML, or secrets.

`POST /sap-phase4-evidence/import` records reviewed DEV/Sandbox evidence that was produced outside the platform, such as SAP GUI validation, SAP Basis scripts, or an externally reviewed sandbox run. It exists because Phase 4 validation evidence may be gathered by SAP teams before every Tool is safely executable from the portal.

Request:

```ts
type SapPhase4EvidenceImportInput = {
  agentKey: "procure-flow";
  toolName: string;
  evidenceType: "read-smoke" | "simulation-smoke" | "write-validation";
  documentNumber?: string;
  documentYear?: string;
  message: string;
  reviewedBy: string;
  inputSummary?: Record<string, unknown>;
  notes?: string;
};
```

The endpoint is administrator-only and writes sanitized evidence into the same evidence store used by Tool smoke and write validation. It must:

- accept only registered Business Tool names
- enforce the expected evidence type for each Tool
- block production imports
- reject raw BAPI/RFC names, raw `/sap/bc/soap/rfc`, raw SOAP/XML, passwords, API keys, tokens, and authorization headers
- return only a sanitized evidence id, business result summary, active SAP system/client, and review metadata
- never become a generic SAP validation log or arbitrary interface selector

Use imported evidence only after a human reviewer has confirmed the DEV/Sandbox result. Imported evidence can satisfy Phase 4 readiness, but it does not replace later end-to-end tests once the Tool is executable through the platform.

`POST /sap-phase4-evidence/import-batch` accepts:

```ts
type SapPhase4EvidenceImportBatchInput = {
  items: SapPhase4EvidenceImportInput[];
};
```

It is designed for the `/admin` "remaining gaps" workflow after SAP/Basis/business reviewers have collected several validated DEV/Sandbox results at once. The backend must validate the whole batch before saving anything. If one item contains unsafe text, a wrong evidence type, a production target, an unknown Tool, or secret-like content, the entire batch is rejected and no partial evidence is recorded.

`GET /sap-phase4-handoff-report` returns the administrator-safe Phase 4 sign-off report. It combines readiness, evidence store persistence, per-Tool evidence ids, document/proposal numbers, sign-off gates, and safety boundaries. It is ready for review only when:

- all first-version Business Tools have reviewed evidence
- evidence storage is persistent, such as `SAP_SMOKE_EVIDENCE_STORE=prisma`
- the active SAP target is non-production
- payment execution remains disabled

The handoff report must not return raw SAP function names, raw SOAP/XML, SAP credentials, LLM keys, bearer material, arbitrary `/sap/bc/soap/rfc` invocation controls, or any generic BAPI/RFC selector.

`GET /sap-phase4-handoff-report/markdown` returns the same sanitized report as Markdown for SAP Basis, security, and business review. It uses the same administrator role gate and must not become a separate data source or bypass for any sign-off condition.

Phase 4 also provides a write-readiness preflight endpoint:

```text
GET /sap-write-preflight
POST /sap-write-validation
```

`GET /sap-write-preflight` does not execute SAP. It returns a sanitized readiness summary for write-intent Business Tools, including:

- active SAP system key/client and execution mode
- whether the executor is ready
- whether write validation is blocked by mock mode, write-disabled policy, production environment, missing executor, or allowlist policy
- per-Tool business name, stage, risk level, confirmation policy, and commit requirement

The response must not include raw BAPI/RFC names, `/sap/bc/soap/rfc` invocation controls, SAP passwords, LLM API keys, bearer tokens, Authorization headers, raw XML, or direct payment execution controls.

`POST /sap-write-validation` is an administrator-only DEV/Sandbox validation endpoint for approved write-intent Business Tools. It is not a business-user workflow API and not a generic SAP function runner. It requires:

- administrator role header
- non-production active SAP system
- mock tools disabled
- write execution enabled
- ready SAP executor
- active system allowlist match
- payment execution disabled
- explicit acknowledgement value `DEV_SANDBOX_WRITE_VALIDATION`

The endpoint returns sanitized validation evidence. It must reject production writes, raw SAP selectors, missing acknowledgement, missing required input, direct payment execution, and any response that would expose secrets or raw SOAP/XML.

Request:

```ts
type SapToolSmokeRequest = {
  agentKey: string;
  toolName: string;
  input?: Record<string, unknown>;
};
```

The endpoint must be called with an administrator role header:

```text
x-sap-agent-role: admin
```

The response is a sanitized Business Tool execution summary:

- `agentKey`
- `toolName`
- `stage`
- `riskLevel`
- `defaultExecution`
- `check`
- `result`
- `execution.mode`
- active SAP system key/client
- executor readiness

The endpoint is not a user workflow API and is not a raw SAP function runner. It must reject unknown tool names, high-risk tools, confirmation-required tools, raw BAPI/RFC selectors, direct `/sap/bc/soap/rfc` invocation controls, secrets, tokens, raw XML, and plaintext credentials.

## Compatibility API

ProcureFlow also keeps this convenience route during v1:

```text
/procure-flow-processes
```

Future SAP agents should use `/agent-processes` with `agentKey`; they should not introduce a new primary process route unless a product review requires it.

## Process Rules

- `agentKey` identifies the selected business agent.
- `currentStage` is agent-specific.
- `currentStatus` uses the shared 5-state model.
- Platform services persist process snapshots through `AgentProcessStore`; business services should not keep their own private process maps.
- `POST /agent-processes/:id/advance` moves a completed stage to the next business stage and may immediately execute low-risk mock work.
- `POST /agent-processes/:id/confirm` resumes a process already waiting at a human checkpoint.
- High-risk actions must enter human confirmation unless the agent has an approved policy exception.
- SAP result summaries must use normalized `RETURN` messages, not raw XML.

## Process Store Boundary

Phase 3 supports both an in-memory Store and a Prisma-backed Store. The in-memory Store keeps local mock-first work lightweight; the Prisma Store persists process snapshots in PostgreSQL for Docker/DEV:

```text
Agent Process API
-> Platform / Agent services
-> AgentProcessStore
-> InMemoryAgentProcessStore or PrismaAgentProcessStore
```

The public `/agent-processes` contract stays the same regardless of the selected Store driver.

## ProcureFlow Mock Flow Contract

For Phase 2, `agentKey = "procure-flow"` supports a complete mock path:

```text
PR Done
-> advance -> PO Done
-> advance -> GR WaitingUser
-> confirm -> GR Done
-> advance -> IV WaitingUser
-> confirm -> IV Done
-> advance -> PAYMENT WaitingUser
-> confirm -> PAYMENT Done
```

Mock document numbers are stable demo values:

| Stage | Mock result |
| --- | --- |
| PR | purchase requisition `1000000010` |
| PO | purchase order `4500001234` |
| GR | material document `5000012345` |
| IV | invoice verification `5105600010` |
| PAYMENT | payment proposal/status `PAY-PROP-2026-0001` |

Payment remains proposal/status only. The platform must not present this mock result as real payment execution.
