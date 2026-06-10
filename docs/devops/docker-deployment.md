# Docker Deployment

## Summary

Docker deployment provides a local and DEV/Sandbox baseline for SAP Agent Platform. It packages Web and API separately and runs PostgreSQL and Redis through official images.

This deployment mode is for local, DEV, and Sandbox validation. It does not make production SAP write access or real payment execution available.

## Services

```text
sap-agent-web      Next.js Web Portal
sap-agent-api      NestJS Backend API
sap-agent-db       PostgreSQL
sap-agent-redis    Redis
```

```mermaid
flowchart LR
  User[User Browser] --> Web[sap-agent-web<br/>Next.js]
  Web --> API[sap-agent-api<br/>NestJS]
  API --> DB[(sap-agent-db<br/>PostgreSQL)]
  API --> Redis[(sap-agent-redis<br/>Redis)]
  API --> SAP[SAP DEV/Sandbox<br/>/sap/bc/soap/rfc]
```

## Files

- `.dockerignore`: keeps node modules, build outputs, caches, and local secrets out of build context.
- `apps/api/Dockerfile`: builds and runs the NestJS API.
- `apps/web/Dockerfile`: builds and runs the Next.js Web portal.
- `docker-compose.yml`: starts Web, API, PostgreSQL, and Redis.
- `docker-compose.dev.yml`: development-oriented override placeholder for mock-first local work.
- `.env.example`: safe local baseline values with no real SAP secrets.

## Build Images

```bash
docker compose build
```

Images:

```text
sap-agent-web:local
sap-agent-api:local
```

## Start The Stack

```bash
docker compose up -d
```

Expected endpoints:

```text
http://localhost:3000
http://localhost:4000/agent-processes
```

Check containers:

```bash
docker compose ps
```

Stop containers:

```bash
docker compose down
```

Remove local data volumes only when you intentionally want a clean database and Redis state:

```bash
docker compose down -v
```

## Environment Variables

Use `.env.example` as the safe baseline. For local overrides, copy it to `.env` and change only non-secret or local-only values.

Key defaults:

```text
SAP_AGENT_ENV=local
AGENT_PROCESS_STORE=memory
SAP_USE_MOCK_TOOLS=true
SAP_WRITE_ENABLED=false
SAP_PAYMENT_EXECUTION_ENABLED=false
HUMAN_CONFIRMATION_REQUIRED=true
```

The Compose API container overrides the process store to `prisma` by default, because the stack includes PostgreSQL. On startup the API runs:

```bash
npx prisma db push --schema apps/api/prisma/schema.prisma
```

This creates or updates the local DEV/Sandbox process snapshot table before the API starts.

SAP real credentials must not be placed in Dockerfiles, committed compose files, or `.env.example`.
Internal LLM API keys and client secrets follow the same rule and should be represented as secret references such as `LLM_API_KEY_REF`.

## DEV/Sandbox SAP Configuration

For DEV/Sandbox, configure:

- SAP system key
- SAP base URL
- SAP client
- SAP credential reference
- allowed BAPI/RFC whitelist
- write flag
- human confirmation policy

Use secret references or a managed secret store for credentials. The frontend must never receive SAP passwords, tokens, or certificates.

## Persistence Notes

PostgreSQL is used by `PrismaAgentProcessStore` when `AGENT_PROCESS_STORE=prisma`.

Current persistence shape:

- `agent_process_snapshots` stores the full platform process payload as JSON.
- list/get/save use `agentKey + process id`.
- this supports refresh recovery and basic process support lookup in Docker/DEV.

Future hardening can split messages, SAP executions, confirmations, and audit events into dedicated tables once the process contract is stable.

Redis is included for the future BullMQ execution queue. It can run unused in the current mock-first scaffold.

## Health Checks

Compose health checks verify:

- Web responds on port `3000`
- API responds on `/agent-processes`
- PostgreSQL accepts connections
- Redis responds to `PING`

## Troubleshooting

### Port Already In Use

Change `WEB_PORT`, `API_PORT`, `POSTGRES_PORT`, or `REDIS_PORT` in `.env`.

### API Is Unhealthy

Check:

```bash
docker compose logs api
```

Confirm `PORT`, `DATABASE_URL`, and `REDIS_URL`.

### Web Cannot Reach API

Check `NEXT_PUBLIC_API_BASE_URL`. For browser access from the host machine, the default is:

```text
http://localhost:4000
```

### SAP Connection Fails

Keep `SAP_USE_MOCK_TOOLS=true` unless DEV/Sandbox endpoint, client, credentials, and allowlist have been approved. Do not use Docker local config to test production writes.

## Production Boundary

Docker Compose is not the final production architecture. Production deployment requires security review, SAP Basis review, secret manager integration, audit retention policy, rollback and compensation procedures, and a production readiness decision.
