# Secrets Management

## Summary

SAP Agent Platform must keep credentials and tokens out of source code, docs examples, frontend bundles, logs, and video/prototype assets.

## Secret Categories

- SAP credentials
- OpenAI API keys
- internal LLM API keys
- internal LLM client secrets
- database credentials
- Redis credentials
- session signing secrets
- CI deploy keys
- webhook secrets

## Storage Rules

- Local development uses environment variables or local secret files excluded from git.
- Shared environments use an approved secrets manager.
- CI uses encrypted secrets from the CI provider.
- Frontend code must not receive SAP or OpenAI secrets.
- SAP account/password and LLM API key configuration screens use masked fields and secret references. API responses may return `credentialRef`, `apiKeyRef`, and account labels, but never raw password or raw key values.
- SAP DEV 300, TEST 600, and PROD 800 credentials must be stored as separate secret references. Switching the active SAP environment must not copy secrets into process payloads.

## Logging Rules

Logs must not include:

- passwords
- bearer tokens
- complete SAP credential material
- OpenAI keys
- internal LLM API keys
- internal LLM bearer tokens
- raw authorization headers
- platform configuration mutation payloads containing secret material

## Rotation

Secrets should be rotatable without code changes. Rotation should verify:

- API startup
- SAP connectivity
- OpenAI connectivity
- internal LLM connectivity
- CI deployment

## Incident Response

If a secret is exposed:

- revoke or rotate it
- identify affected environment
- inspect logs and commits
- record incident evidence
- review whether process or SAP data was accessed
