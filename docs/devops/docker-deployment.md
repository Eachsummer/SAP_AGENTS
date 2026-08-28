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
SAP_SMOKE_EVIDENCE_STORE=memory
PLATFORM_CONFIG_STORE=memory
SAP_USE_MOCK_TOOLS=true
SAP_WRITE_ENABLED=false
SAP_PAYMENT_EXECUTION_ENABLED=false
HUMAN_CONFIRMATION_REQUIRED=true
```

`.env.example` keeps memory stores as the safest local baseline. The Compose API container overrides the process store, smoke evidence store, and platform configuration store to `prisma` by default because the stack includes PostgreSQL. On startup the API runs:

```bash
npx prisma db push --schema apps/api/prisma/schema.prisma
```

This creates or updates the local DEV/Sandbox process snapshot table before the API starts.

For Phase 4 DEV/Sandbox handoff, use:

```text
AGENT_PROCESS_STORE=prisma
SAP_SMOKE_EVIDENCE_STORE=prisma
PLATFORM_CONFIG_STORE=prisma
```

`/admin` Phase 4 Readiness shows the active evidence store driver. If it shows `memory`, the evidence is useful for local testing but is not durable enough for DEV/Sandbox sign-off because it is lost when the API restarts.

Before running real DEV/Sandbox Tool smoke, configure the active SAP target into real-ready mode from the host:

```bash
PHASE4_SAP_SYSTEM_KEY=s4-dev-300 \
PHASE4_SAP_BASE_URL=https://sap-dev.example.internal \
PHASE4_SAP_CLIENT=300 \
PHASE4_SAP_CREDENTIAL_REF=secret:sap-s4-dev-300 \
npm run phase4:configure:sap-real-ready
```

The command updates the running API through the platform configuration API, activates the selected SAP system, checks `GET /platform-config/sap-read-preflight`, and prints only sanitized configuration and handoff status. It does not accept or print plaintext SAP passwords.

The API process must receive the matching non-production credential bridge variables through the environment or a managed secret mechanism:

```text
SAP_CREDENTIAL_SAP_S4_DEV_300_USERNAME=
SAP_CREDENTIAL_SAP_S4_DEV_300_PASSWORD=
SAP_CREDENTIAL_SAP_S4_TEST_600_USERNAME=
SAP_CREDENTIAL_SAP_S4_TEST_600_PASSWORD=
```

The variable names above are allowed in `.env` or enterprise secret injection. `.env.example` keeps them blank, and real values must not be committed.

To restore the selected SAP target to safe mock mode after a validation rehearsal:

```bash
PHASE4_SAP_SYSTEM_KEY=s4-dev-300 \
PHASE4_RESET_MOCK=true \
npm run phase4:configure:sap-real-ready
```

After Docker starts the API with PostgreSQL persistence, the Phase 4 handoff report can be checked from the host:

```bash
npm run phase4:status:audit
```

This diagnostic audit runs safe mock IO checks for all first-version Business Tools and summarizes health, preflight, readiness, and handoff gates. It does not call real SAP through write Tools and does not fail simply because the handoff is not ready.

Generate a reviewer evidence worksheet for the active SAP target when SAP Basis/business validation is ready:

```bash
PHASE4_EVIDENCE_TEMPLATE_FILE=/tmp/phase4-reviewed-evidence.template.json \
npm run phase4:evidence:template
```

The generated worksheet includes `templateOnly` markers so it cannot be imported accidentally. Reviewers must replace template values with real DEV/Sandbox evidence and remove those markers before `PHASE4_EVIDENCE_FILE=... npm run phase4:handoff:smoke`.

For SAP Basis/developer allowlist review, generate the internal mapping audit:

```bash
PHASE4_MAPPING_AUDIT_MARKDOWN_FILE=/tmp/phase4-mapping-audit.md \
PHASE4_MAPPING_AUDIT_STRICT=true \
npm run phase4:mapping:audit
```

The mapping audit is not a business-user artifact. It may include raw SAP function names for internal SAP Basis review only.

After `phase4:configure:sap-real-ready` passes and `/sap-health` is healthy, run the approved real read/simulation smoke sequence:

```bash
PHASE4_REAL_READ_SMOKE_FILE=/tmp/phase4-real-read-smoke.json \
npm run phase4:real-smoke:read
```

This command is intentionally strict. It fails in mock mode, fails when credential env bridge is missing, and fails when `/sap-health` is not healthy.

To export safe Tool input samples for SAP reviewers and administrators:

```bash
npm run phase4:tool-inputs:export
```

The samples are written to `docs/sap/phase4-tool-inputs/` and can be copied into the Admin Tool IO panel or used as reviewed input files for controlled DEV/Sandbox write validation.

To batch-test the exported samples against the administrator-only Tool IO endpoint:

```bash
npm run phase4:tool-io:samples
```

The command should pass before handing sample inputs to SAP reviewers for DEV/Sandbox validation.

To check whether Phase 4 can be closed:

```bash
npm run phase4:completion:audit
```

Use strict mode in CI or final review:

```bash
PHASE4_COMPLETION_AUDIT_STRICT=true npm run phase4:completion:audit
```

Strict mode should fail until the active DEV/Sandbox SAP target is healthy, evidence is durable, every MVP Business Tool has reviewed evidence, and the handoff report is ready for review.

Verify the persistent evidence store separately after Compose is running:

```bash
npm run phase4:evidence-store:check
```

The command fails if the API still uses memory storage, PostgreSQL is unreachable, or the Prisma evidence table is missing.

For controlled DEV/Sandbox write validation after `/sap-write-preflight` is clean:

```bash
PHASE4_WRITE_TOOL=create_purchase_requisition \
PHASE4_WRITE_INPUT_FILE=docs/sap/phase4-tool-inputs/create_purchase_requisition.sample.json \
PHASE4_WRITE_ACK=DEV_SANDBOX_WRITE_VALIDATION \
npm run phase4:real-write:validate
```

This is the CLI wrapper around `POST /sap-write-validation`. It must not be used against production, and it will fail if the active SAP target is still mock, write-disabled, executor-missing, or outside the allowlist.

To create a single review package for SAP Basis, security, and business reviewers:

```bash
PHASE4_HANDOFF_DIR=/tmp/sap-agent-phase4-handoff \
npm run phase4:handoff:pack
```

Use strict mode as the final gate:

```bash
PHASE4_HANDOFF_PACK_STRICT=true \
PHASE4_HANDOFF_DIR=/tmp/sap-agent-phase4-handoff \
npm run phase4:handoff:pack
```

For the actual handoff gate, use:

```bash
npm run phase4:handoff:smoke
```

If reviewed DEV/Sandbox evidence has been exported into the approved import format, import and check it in one command:

```bash
PHASE4_EVIDENCE_FILE=docs/sap/phase4-reviewed-evidence.sample.json npm run phase4:handoff:smoke
```

The checked-in sample file documents the required shape only. Do not use it as real handoff evidence.

To generate a Markdown review artifact from the running API:

```bash
PHASE4_HANDOFF_MARKDOWN_FILE=/tmp/phase4-handoff.md npm run phase4:handoff:smoke
```

This command still fails when the handoff report is not ready. The Markdown file is a review artifact, not a bypass for the Phase 4 gates.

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

PostgreSQL is used by `PrismaAgentProcessStore` when `AGENT_PROCESS_STORE=prisma` and by `PrismaSapToolSmokeEvidenceStore` when `SAP_SMOKE_EVIDENCE_STORE=prisma`.

Current persistence shape:

- `agent_process_snapshots` stores the full platform process payload as JSON.
- list/get/save use `agentKey + process id`.
- this supports refresh recovery and basic process support lookup in Docker/DEV.
- `sap_tool_smoke_evidence` stores sanitized Phase 4 Tool smoke evidence by `evidenceId`.
- evidence rows include actor, Tool name, SAP system/client, success flag, and sanitized evidence JSON.
- Phase 4 readiness should be considered durable only when `SAP_SMOKE_EVIDENCE_STORE=prisma`.
- `npm run phase4:evidence-store:check` must also pass; the driver name alone is not sufficient evidence of database reachability.

Future hardening can split messages, SAP executions, confirmations, and audit events into dedicated tables once the process contract is stable.

Redis is included for the future BullMQ execution queue. It can run unused in the current mock-first scaffold.

## Health Checks

Compose health checks verify:

- Web responds on port `3000`
- API responds on `/agent-processes`
- PostgreSQL accepts connections
- Redis responds to `PING`

The administrator-only `GET /sap-evidence-store-health` endpoint additionally verifies the Phase 4 evidence store. With the Compose default it should report `driver = prisma`, `reachable = true`, `schemaReady = true`, and `handoffReady = true`.

## Troubleshooting

### Docker Hub TLS Timeout For Data Services

If Docker Hub fails while resolving `postgres:16-alpine` or `redis:7-alpine` with a TLS handshake timeout, pull the same official-library images from public ECR and tag them with the Compose names:

```bash
docker pull public.ecr.aws/docker/library/postgres:16-alpine
docker tag public.ecr.aws/docker/library/postgres:16-alpine postgres:16-alpine
docker pull public.ecr.aws/docker/library/redis:7-alpine
docker tag public.ecr.aws/docker/library/redis:7-alpine redis:7-alpine
docker compose up -d db redis
```

Do not substitute an old local PostgreSQL image merely to bypass the download. The project baseline is PostgreSQL 16.

For a host-run API with Docker-hosted PostgreSQL, keep these non-secret values in ignored `.env.local`:

```text
DATABASE_URL=postgresql://sap_agents:sap_agents@127.0.0.1:5432/sap_agents
AGENT_PROCESS_STORE=prisma
SAP_SMOKE_EVIDENCE_STORE=prisma
```

Then initialize and verify:

```bash
DATABASE_URL=postgresql://sap_agents:sap_agents@127.0.0.1:5432/sap_agents npm run prisma:push -w @sap-agents/api
npm run phase4:evidence-store:check
```

### Port Already In Use

Change `WEB_PORT`, `API_PORT`, `POSTGRES_PORT`, or `REDIS_PORT` in `.env`.

### API Is Unhealthy

Check:

```bash
docker compose logs api
```

Confirm `PORT`, `DATABASE_URL`, and `REDIS_URL`.

### Docker Build Cannot Pull Node Base Image

If `docker compose build` fails while loading metadata for `docker.io/library/node:22-slim`, and the error mentions `failed to fetch anonymous token` or `i/o timeout`, the project build did not reach application compilation. Treat this as a Docker Hub network or registry access issue.

Suggested checks:

```bash
docker pull node:22-slim
docker compose build
```

If the pull still times out, configure an approved company registry mirror or retry from a network that can reach Docker Hub. Do not change application code or SAP configuration to work around this failure.

### Web Cannot Reach API

Check `NEXT_PUBLIC_API_BASE_URL`. For browser access from the host machine, the default is:

```text
http://localhost:4000
```

### SAP Connection Fails

Keep `SAP_USE_MOCK_TOOLS=true` unless DEV/Sandbox endpoint, client, credentials, and allowlist have been approved. Do not use Docker local config to test production writes.

## Production Boundary

Docker Compose is not the final production architecture. Production deployment requires security review, SAP Basis review, secret manager integration, audit retention policy, rollback and compensation procedures, and a production readiness decision.
