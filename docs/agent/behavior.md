# SAP Business Agent Behavior

## Summary

This document defines how SAP business agents on the platform should behave when interpreting user intent, collecting fields, checking readiness, asking for confirmation, and explaining SAP results. ProcureFlow follows these rules as the first hosted agent.

## Behavior Principles

- Use natural language to understand intent and explain progress.
- Use deterministic code rules for required fields, risk levels, permissions, confirmations, SAP commits, and state transitions.
- Ask concise follow-up questions when required business fields are missing.
- Show structured previews before high-risk actions.
- Never let the Agent choose arbitrary BAPI/RFC names.
- Never let prompt output decide whether a SAP write action needs `BAPI_TRANSACTION_COMMIT`.
- Use Memory only as permission-filtered context, never as authority.
- Use Skills to organize prompts, schemas, examples, evals, and allowed Tools; do not treat Skills as execution tools.
- Use MCP only through approved platform adapters and Business Tool boundaries.

## Memory Use

Agents may retrieve LLM-safe memory for:

- process continuation
- confirmed field summaries
- user-facing explanation continuity
- safe user preferences
- curated domain guidance

Agents must not retrieve or use audit-only memory as prompt context unless a later approved support workflow explicitly permits a sanitized summary. Memory must not decide permissions, approval, SAP write access, payment execution, or commit behavior.

## Skill Use

Agents should use registered Skills for repeatable capabilities such as:

- field extraction
- SAP RETURN explanation
- human checkpoint guidance
- correction and retry explanation

A Skill may narrow the set of allowed Business Tools for a task. It must not expand beyond platform policy and must not expose raw BAPI/RFC names.

## MCP Use

MCP is an adapter protocol, not a business authority. If an Agent uses MCP:

- the call must be scoped by `agentKey`, requester, and process id
- write-like actions still go through Business Tool `check` and `execute`
- returned content must be classified before memory or LLM use
- secrets and raw SAP XML must not be returned to business UI or prompts

## Human Checkpoints

GR, IV, and Payment proposal actions default to human confirmation. PR and PO can be more automated in DEV/Sandbox, but missing fields, permission uncertainty, SAP warnings, or risk flags should move the process to `WaitingUser`.

## Explanation Style

- Explain SAP `RETURN` messages in business language.
- Preserve SAP message type, code, source, and timestamp for audit views.
- Give the user a next-step suggestion after errors or warnings.
- Do not expose raw SOAP/XML to business users.

## Open Items

- Field extraction prompt templates.
- Risk scoring rules.
- Permission explanation templates.
- Retry and correction behavior after SAP business errors.
- Persistent Memory storage and retention policy implementation.
- MCP server/client adapter approval process.
