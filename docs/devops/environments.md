# Environments

## Summary

This document defines environment boundaries for SAP Agent Platform. The default development posture is Mock-first and DEV/Sandbox-only for SAP validation.

## Environment Matrix

| Environment | Purpose | SAP write access | Human confirmation | Data policy |
| --- | --- | --- | --- | --- |
| local | developer testing | disabled by default | required for high-risk mock actions | synthetic data |
| dev | API/Web integration | DEV-only when configured | required for GR/IV/Payment proposal | synthetic or approved test data |
| sandbox | SAP validation | Sandbox-only with approved credentials | required for all write actions until policy matures | approved SAP test data |
| staging | production-like rehearsal | disabled until reviewed | required for all high-risk actions | masked or controlled data |
| prod | controlled operation | disabled until production approval | required by approved policy | governed business data |

## Required Environment Variables

Expected categories:

- API runtime port
- Web runtime URL
- database URL
- Redis URL
- SAP endpoint
- SAP client
- SAP credential reference
- OpenAI credential reference
- internal LLM provider endpoint
- internal LLM API key reference
- environment name
- feature flags for SAP writes and payment boundaries

Secrets must be injected through environment variables or a secrets manager. They must not be committed.

The Docker baseline uses `.env.example` for safe defaults and may use a local `.env` file for overrides. `.env.example` must not contain real SAP IPs, users, passwords, tokens, or certificates.
It also must not contain real internal LLM API keys, bearer tokens, or client secrets.

## SAP Write Controls

- Local mode defaults to mock Tools.
- DEV/Sandbox writes require explicit configuration.
- Production writes require a separate review and approval.
- Payment remains proposal/status only in MVP.

## Feature Flags

Recommended flags:

- `SAP_AGENT_ENV`
- `SAP_WRITE_ENABLED`
- `SAP_PAYMENT_EXECUTION_ENABLED`
- `SAP_USE_MOCK_TOOLS`
- `HUMAN_CONFIRMATION_REQUIRED`
- `AGENT_PROCESS_STORE`
- `SAP_SMOKE_EVIDENCE_STORE`
- `PLATFORM_CONFIG_STORE`

`SAP_PAYMENT_EXECUTION_ENABLED` should remain false for the current product scope.

## Docker Defaults

Local Docker Compose should start with:

```text
SAP_AGENT_ENV=local
SAP_USE_MOCK_TOOLS=true
SAP_WRITE_ENABLED=false
SAP_PAYMENT_EXECUTION_ENABLED=false
HUMAN_CONFIRMATION_REQUIRED=true
AGENT_PROCESS_STORE=memory
SAP_SMOKE_EVIDENCE_STORE=memory
PLATFORM_CONFIG_STORE=memory
```

For Docker-based DEV/Sandbox validation, Compose should run the API with:

```text
AGENT_PROCESS_STORE=prisma
SAP_SMOKE_EVIDENCE_STORE=prisma
PLATFORM_CONFIG_STORE=prisma
```

This keeps process snapshots, Phase 4 Tool evidence, and the active SAP/LLM configuration in PostgreSQL across container restarts. Memory stores are acceptable for local developer work only.

PostgreSQL and Redis are available through service names:

```text
DATABASE_URL=postgresql://sap_agents:sap_agents@db:5432/sap_agents
REDIS_URL=redis://redis:6379
```
