# Deployment

## Summary

This document defines the target deployment model for SAP Agent Platform. The first implementation can run locally and in DEV/Sandbox before any production deployment path is approved.

## Components

- Web: Next.js portal.
- API: NestJS backend and Agent runtime.
- Database: PostgreSQL for processes, messages, SAP executions, and audit records.
- Queue: Redis and BullMQ when asynchronous Tool execution is introduced.
- SAP: S/4HANA On-Prem through `/sap/bc/soap/rfc`.

## Local Deployment

Local development should support:

```bash
npm run dev:api
npm run dev
```

Mock SAP Tools are preferred locally.

Docker Compose is the first packaged deployment baseline:

```bash
docker compose build
docker compose up -d
```

It starts Web, API, PostgreSQL, and Redis as separate containers. In Compose, the API uses `AGENT_PROCESS_STORE=prisma` for process snapshots and `SAP_SMOKE_EVIDENCE_STORE=prisma` for Phase 4 Tool smoke evidence. See [Docker Deployment](docker-deployment.md).

## DEV/Sandbox Deployment

DEV/Sandbox should provide:

- environment-specific config
- managed PostgreSQL or approved local service
- managed Redis or approved local service
- SAP endpoint restricted to non-production systems
- secrets from a managed store
- logs and metrics export

DEV/Sandbox deployments should keep `SAP_USE_MOCK_TOOLS=true` until SAP Basis has approved the endpoint, credentials, allowlist, and write policy. Database persistence can be enabled independently of SAP writes.

## Container Target

The first container target uses separate images for Web and API:

```text
sap-agent-web:<version>
sap-agent-api:<version>
```

Images should not contain:

- SAP credentials
- OpenAI keys
- environment-specific secrets
- generated local caches that are not required at runtime

## Kubernetes Target

If Kubernetes is used later, define:

- separate deployments for Web and API
- readiness and liveness probes
- config maps for non-secret config
- secrets for credentials
- network policy for SAP endpoint access
- horizontal scaling only after process locking and queue semantics are stable

## Deployment Preconditions

Before deploying beyond local:

- CI checks pass
- environment config is reviewed
- SAP endpoint is confirmed non-production
- rollback path is documented
- high-risk confirmation policy is enabled
