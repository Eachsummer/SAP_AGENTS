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

## Platform Capabilities API Draft

Phase 3 should add an admin-safe governance summary for platform capabilities:

```text
GET /platform-capabilities
GET /platform-capabilities/skills
GET /platform-capabilities/mcp
GET /platform-capabilities/memory-policy
```

The first frontend implementation may use seed/mock data while the API is being finalized. The route target remains `/admin/platform-capabilities`.

Capability responses should include:

- registered Agent summaries
- registered Skill summaries and allowed business tool names
- Memory categories and LLM visibility classes
- MCP client/server adapter status and safe exposed tool descriptors
- Business Tool boundary summaries

Capability responses must not include prompt bodies, raw SAP passwords, LLM API keys, bearer tokens, Authorization headers, raw SAP XML, raw `/sap/bc/soap/rfc` invocation controls, or arbitrary BAPI/RFC selectors.

These APIs are governance summaries. They must not execute SAP Tools, call MCP tools, or modify active SAP/LLM configuration.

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
