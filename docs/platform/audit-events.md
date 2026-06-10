# Audit Events

## Summary

Audit events are shared platform evidence for Agent decisions, human confirmations, Tool runs, and SAP results.

## Event Shape

```ts
type AuditEvent = {
  processId: string;
  agentKey: string;
  stage: string;
  status: AgentStatus;
  action: string;
  actor?: string;
  occurredAt: string;
  metadata?: Record<string, unknown>;
};
```

## Required Event Categories

- process created
- user message received
- fields extracted
- readiness checked
- confirmation requested
- confirmation accepted or rejected
- Tool check started/completed
- Tool execution started/completed
- SAP `RETURN` parsed
- process state changed
- business error or technical exception recorded

## Rules

- Do not log SAP credentials or tokens.
- Preserve SAP document numbers and normalized `RETURN` messages.
- Raw XML is technical diagnostic data, not the default business audit view.
- Audit data must be enough to explain who approved what, which Tool executed, and what SAP returned.
