# LLM Data Policy

## Summary

LLM usage must be limited to the minimum data needed for intent understanding, field extraction, follow-up, and explanation. Deterministic platform code owns permissions, risk policy, SAP commit behavior, and high-risk execution.

## Allowed Inputs

The model may receive:

- user request text
- relevant process stage
- non-sensitive draft fields
- normalized SAP `RETURN` message content for explanation
- policy summaries needed to phrase follow-up questions

## Provider Configuration

Internal LLM provider endpoint, model, allowed use cases, and data policy are platform configuration. The platform reserves OpenAI-compatible and Anthropic-compatible provider formats. API keys and client secrets are stored only as secret references such as `apiKeyRef`; they must not be stored as ordinary database fields or returned to the frontend.

Frontend configuration pages may show provider status, provider type, model name, endpoint, secret provider, and secret reference. They may let an admin enter or select the active model. They must not show raw API keys, bearer tokens, client secrets, or full authorization headers.

## Restricted Inputs

Avoid sending:

- SAP credentials
- raw authorization headers
- raw SOAP/XML
- unnecessary supplier financial details
- bank details if introduced
- broad historical process records unrelated to the current task

## Outputs

Model output may be used for:

- candidate field extraction
- user-facing summaries
- follow-up question text
- explanation of normalized SAP errors

Model output must be validated before it changes process state or Tool input.

## Logging And Retention

Record enough information to debug Agent behavior:

- prompt template version
- model output category
- process id
- validation result

Do not store raw prompts or raw model responses longer than the approved retention policy. If raw content is retained for diagnostics, classify it as AI interaction data.

## Forbidden Decisions

LLM output cannot decide:

- SAP authorization
- human confirmation bypass
- payment execution
- BAPI commit
- idempotency outcome
- production readiness
