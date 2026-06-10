# CI/CD

## Summary

This document defines the target CI/CD checks for SAP Agent Platform. It describes the intended pipeline; it does not create a CI workflow file by itself.

## Pipeline Stages

### Install

```bash
npm ci
```

Use lockfile-based installation in CI.

### Static Checks

```bash
npm run typecheck
```

If linting is added, it should run before build.

### Tests

```bash
npm test
```

Required test categories:

- shared schema tests
- state machine tests
- Tool Registry tests
- SAP RETURN parsing tests
- API smoke tests once API routes are implemented

### Build

```bash
npm run build
```

Build must cover Web, API, and shared packages according to the monorepo scripts.

### Docker Build

For deployment branches, CI should also validate:

```bash
docker compose config
docker compose build
```

Release image tags should follow:

```text
sap-agent-web:<version>
sap-agent-api:<version>
```

Images must not include real SAP credentials, OpenAI keys, or environment-specific secrets.

### Frontend QA

For major UI changes:

- run local Web/API
- verify platform workbench
- verify ProcureFlow workbench
- verify confirmation and result pages
- check mobile layout for no horizontal overflow

### HyperFrames Video Check

For video project changes only:

```bash
cd docs/frontend/videos/procure-flow-agent-launch
npm run check
```

Rendering is not required for every CI run because it can be slow, but release branches should keep render artifacts current.

## Merge Gates

A pull request should not merge when:

- typecheck fails
- tests fail
- build fails
- high-risk Agent behavior changes lack tests
- SAP write behavior changes lack review
- Payment wording implies direct real payment execution

## Artifact Expectations

Future CI should publish:

- Web build output
- API build output
- Web and API Docker image tags for deployment branches
- test result summary
- frontend smoke screenshots when browser QA is automated
- HyperFrames render artifact for video changes when requested
