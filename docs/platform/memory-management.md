# Platform Memory Management

## Summary

Memory Management is the platform capability for storing, summarizing, retrieving, and filtering context across Agent runs. It helps Agents remember process state, conversation history, user preferences, and reusable domain knowledge without turning memory into an approval, permission, or SAP execution decision source.

Memory is context. It is not authority.

## Memory Types

### Process Memory

Process Memory stores the recoverable state of a running Agent process:

- current stage and status
- extracted fields
- draft business data
- pending confirmation reason
- last SAP result summary
- idempotency keys and retry hints

It can be used by the Agent and frontend to resume a process after refresh.

### Conversation Memory

Conversation Memory stores summarized user/AI conversation context:

- user intent
- confirmed facts
- low-confidence fields
- follow-up questions
- AI explanations already shown to the user

Only sanitized summaries should be used as LLM context. Full raw transcripts may contain sensitive data and should follow the LLM data policy.

### User Preference Memory

User Preference Memory stores reusable user-level defaults when allowed by policy:

- preferred company code
- common plant or purchase organization
- preferred language and display density
- frequently used material categories

User preference memory must be permission-filtered by user identity and must not override SAP authorization.

### Domain Knowledge Memory

Domain Knowledge Memory stores curated business knowledge that can help interpretation:

- ProcureFlow field examples
- master-data explanation snippets
- common SAP RETURN explanations
- process playbook fragments

Domain Knowledge Memory should be curated or evaluated. It should not silently learn unverified SAP rules from one user conversation and apply them globally.

### Audit Memory

Audit Memory stores evidence:

- user input
- Agent decisions
- human confirmation records
- Tool checks
- Tool execution summaries
- SAP RETURN messages

Audit Memory is not automatically available to LLM prompts. It is used for compliance, support, incident response, and process reconstruction.

## LLM Visibility

Every memory record must have a visibility class:

| Visibility | LLM Use | Purpose |
| --- | --- | --- |
| `llm_allowed` | Allowed after permission filtering and redaction | Safe summaries and business context |
| `redacted_required` | Not directly allowed | May be summarized only after deterministic redaction |
| `audit_only` | Not allowed | Compliance, support, and forensic review |

The Memory Manager must filter by `agentKey`, process id, user identity, and data classification before returning context to the Agent.

## Lifecycle

```mermaid
flowchart LR
  Write[写入记忆] --> Classify[分类与可见性]
  Classify --> Summarize[摘要/脱敏]
  Summarize --> Retrieve[按权限检索]
  Retrieve --> Use[Agent 使用允许上下文]
  Use --> Expire[过期/归档]
  Expire --> Delete[按策略删除]
```

Lifecycle requirements:

- Write memory only from platform-controlled events.
- Classify memory before it can be retrieved.
- Summarize long conversations before sending them to LLM.
- Redact passwords, API keys, bearer tokens, SAP credentials, raw XML with secrets, and authorization headers.
- Filter memory by requester, `agentKey`, process id, and role.
- Expire or archive memory according to environment and data classification.
- Delete user preference memory when required by policy.

## ProcureFlow Use Cases

ProcureFlow can use memory for:

- remembering confirmed PR fields during PO creation
- explaining why GR/IV/Payment proposal needs confirmation
- carrying SAP RETURN explanation into the next step
- recovering the current stage after page refresh
- applying safe user display preferences

ProcureFlow must not use memory for:

- bypassing human confirmation
- deciding SAP authorization
- approving payment execution
- deciding whether `BAPI_TRANSACTION_COMMIT` is required
- restoring or replaying a write action without idempotency checks

## Code Skeleton

The current lightweight skeleton lives in:

```text
apps/api/src/platform/memory/
```

It currently supports in-memory records, LLM-safe retrieval, and secret-like field redaction. Later persistence should connect this layer to PostgreSQL/Prisma and the audit event model.

## Non-Negotiable Rules

- Memory permissions must not be bypassed by Agent prompts, frontend code, MCP adapters, or Business Tools.
- Audit Memory is not prompt context by default.
- Secrets must not be returned to LLM calls or frontend runtime state.
- Memory is not an approval engine.
- Production retention and deletion rules must be reviewed with security and compliance before go-live.
