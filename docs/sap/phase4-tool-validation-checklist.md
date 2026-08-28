# Phase 4 SAP Tool Validation Checklist

## Summary

Phase 4 validates real SAP DEV/Sandbox integration. The platform already has Business Tool abstractions, mock execution, SAP mapping skeletons, `/sap/bc/soap/rfc` client code, executor readiness checks, and role-gated administrator configuration. Phase 4 turns selected SAP BAPI/RFC mappings into verified non-production Tool implementations.

Placeholder configuration is never readiness evidence. Hosts containing the reserved `example` label and credential references beginning with `mock-secret:`, `mock:`, `placeholder:`, or `example:` must fail endpoint/credential preflight and must not create a SAP executor, even if matching environment variables exist.

This checklist must be updated after each SAP DEV/Sandbox smoke.

## Admin Tool Smoke API

Phase 4 introduces an administrator-only smoke endpoint for validating approved Business Tools before wiring them into broader ProcureFlow runs:

```text
GET  /sap-tool-io-test/options
POST /sap-tool-io-test
GET  /sap-phase4-readiness
GET  /sap-evidence-store-health
POST /sap-phase4-evidence/import
POST /sap-phase4-evidence/import-batch
GET  /sap-phase4-handoff-report
POST /sap-tool-smoke
```

Use `/sap-tool-io-test` first when developing or reviewing a Business Tool. It validates the Tool's business input/output contract in mock mode and must cover every first-version Tool:

- `create_purchase_requisition`
- `create_purchase_order`
- `simulate_goods_receipt`
- `post_goods_receipt`
- `verify_invoice`
- `create_payment_proposal`
- `query_payment_status`

This endpoint does not call SAP, does not commit, and must not expose mapped SAP function names. It is for Tool IO contract testing, not DEV/Sandbox integration evidence.

Use `GET /sap-phase4-readiness` as the Phase 4 progress and completion summary. It must list every first-version Tool, show whether IO/smoke/write-validation evidence is complete, and return blockers/next actions without exposing raw SAP function names.

The readiness response also shows the active evidence store. Local memory evidence is acceptable for developer smoke, but DEV/Sandbox handoff evidence should be persisted with `SAP_SMOKE_EVIDENCE_STORE=prisma`.

Before collecting handoff evidence, verify that the configured persistent store and its Prisma table are actually reachable:

```bash
npm run phase4:evidence-store:check
```

This command calls the administrator-only `GET /sap-evidence-store-health` endpoint. It fails in memory mode, when PostgreSQL is unreachable, or when the `sap_tool_smoke_evidence` table is missing. A `driver = prisma` configuration alone is not proof of durable storage.

Readiness only counts evidence that matches the currently active SAP `systemKey` and `client`. Evidence collected on DEV 300 must not satisfy TEST 600 or any other client after the active environment is switched.

Use `POST /sap-phase4-evidence/import` when DEV/Sandbox validation evidence is produced outside the platform, for example by SAP GUI, SAP Basis scripts, controlled manual BAPI validation, or a reviewed sandbox run. This endpoint records only reviewed Business Tool evidence. It is not an escape hatch for arbitrary SAP calls.

The import endpoint must:

- require administrator role
- accept registered Business Tool names only
- enforce the required evidence type for the selected Tool
- write the sanitized evidence into the Phase 4 evidence store
- reject production imports
- reject raw BAPI/RFC names, raw SOAP/RFC paths, raw XML, passwords, API keys, tokens, and authorization headers
- display evidence in `/admin` readiness and history with a stable `IMPORT-...` id

`POST /sap-phase4-evidence/import-batch` supports the same contract for multiple reviewed evidence items. It should be used only after the evidence has been reviewed outside the platform. The backend validates the full batch first; any unsafe item rejects the whole batch and prevents partial evidence from being recorded.

Imported evidence may satisfy Phase 4 readiness for a Tool only when a business/SAP reviewer has confirmed the DEV/Sandbox result. It does not bypass later end-to-end ProcureFlow testing.

Use `GET /sap-phase4-handoff-report` after evidence collection. The report is the Phase 4 review artifact for SAP Basis, security, and business reviewers. It summarizes:

- active SAP system/client and environment
- evidence store driver and whether evidence is persistent
- completed Tool count and blockers
- sign-off gates
- per-Tool evidence id, document/proposal number, actor, mode, and next action
- safety boundaries, including no raw SAP selector and payment proposal/status only

The report can be `ready-for-review` only when every Tool has reviewed evidence, evidence is stored durably, the target is non-production, the active SAP executor is real-ready, and payment execution remains disabled.

The handoff report uses the same active system/client filter as readiness. If administrators switch from DEV 300 to TEST 600, the report must require TEST 600 evidence and must not reuse DEV 300 evidence.

Complete imported evidence is not enough by itself. If the active SAP target still has `useMockTools = true`, or the executor cannot be created from the configured endpoint, client, and credential reference, the handoff report must stay `not-ready`.

Use `GET /sap-phase4-handoff-report/markdown` to export the same sanitized report as a Markdown review artifact. It is administrator-only and uses the same safety boundary as the JSON report.

For command-line handoff validation, use:

```bash
npm run phase4:handoff:smoke
```

This checks the running API's current `GET /sap-phase4-handoff-report` output and fails when the handoff is not ready.

For day-to-day Phase 4 diagnostics, use:

```bash
npm run phase4:status:audit
```

This command calls the running API, runs every approved Business Tool through `/sap-tool-io-test` in mock IO mode, checks SAP health, read preflight, smoke options, write preflight, readiness, and the handoff gates, then prints a sanitized summary. It is meant to answer "what is still missing?" without requiring real SAP connectivity.

To save the audit artifact:

```bash
PHASE4_AUDIT_JSON_FILE=/tmp/phase4-audit.json \
PHASE4_AUDIT_MARKDOWN_FILE=/tmp/phase4-audit.md \
npm run phase4:status:audit
```

By default, `phase4:status:audit` does not fail just because Phase 4 is not ready. For CI or a release gate, enable strict mode:

```bash
PHASE4_AUDIT_STRICT=true npm run phase4:status:audit
```

Strict mode fails unless the handoff report is `ready-for-review`.

To generate a reviewer worksheet for the active SAP target:

```bash
PHASE4_EVIDENCE_TEMPLATE_FILE=/tmp/phase4-reviewed-evidence.template.json \
npm run phase4:evidence:template
```

The template is generated from the current `/sap-phase4-readiness` response, including the active SAP `systemKey`, `client`, required evidence type, and next action for each Business Tool. It is intentionally not import-ready: each item contains `inputSummary.templateOnly = true`, and the backend rejects template-only evidence. SAP/business reviewers must replace the template values with reviewed DEV/Sandbox evidence and remove `templateOnly` before importing.

Use the template to collect evidence for:

- read smoke evidence for `query_payment_status`
- simulation smoke evidence for `simulate_goods_receipt`
- write validation evidence for PR, PO, GR, IV, and Payment proposal Tools

Do not add raw BAPI/RFC names, raw `/sap/bc/soap/rfc`, SOAP/XML, passwords, API keys, tokens, or Authorization headers to the evidence worksheet.

For SAP Basis/developer mapping review only, generate an internal mapping audit:

```bash
PHASE4_MAPPING_AUDIT_JSON_FILE=/tmp/phase4-mapping-audit.json \
PHASE4_MAPPING_AUDIT_MARKDOWN_FILE=/tmp/phase4-mapping-audit.md \
PHASE4_MAPPING_AUDIT_STRICT=true \
npm run phase4:mapping:audit
```

This internal artifact lists each Business Tool's mapped SAP function, read/write intent, commit requirement, payload top-level keys, payment boundary, and a suggested active-system allowlist. It is allowed to contain raw SAP function names for SAP Basis review, but those names must not be exposed in Agent prompts, business-user pages, MCP descriptors, or frontend controls.

To generate the complete Phase 4 handoff package:

```bash
PHASE4_HANDOFF_DIR=/tmp/sap-agent-phase4-handoff \
npm run phase4:handoff:pack
```

The package contains:

- `README.md`
- `handoff-report.json`
- `handoff-report.md`
- `status-audit.json`
- `status-audit.md`
- `mapping-audit.internal.json`
- `mapping-audit.internal.md`
- `reviewed-evidence.template.json`
- `manifest.json`

Default mode generates the package even when Phase 4 is not ready, so reviewers can see blockers. For a release or CI gate:

```bash
PHASE4_HANDOFF_PACK_STRICT=true \
PHASE4_HANDOFF_DIR=/tmp/sap-agent-phase4-handoff \
npm run phase4:handoff:pack
```

Strict mode fails unless the handoff report is `ready-for-review`.

Before that check can pass in DEV/Sandbox, the active SAP system must be configured for real execution readiness:

```bash
PHASE4_SAP_SYSTEM_KEY=s4-dev-300 \
PHASE4_SAP_BASE_URL=https://sap-dev.example.internal \
PHASE4_SAP_CLIENT=300 \
PHASE4_SAP_CREDENTIAL_REF=secret:sap-s4-dev-300 \
npm run phase4:configure:sap-real-ready
```

This command is a configuration/preflight helper only. It switches the target system away from mock mode, activates it, checks `GET /platform-config/sap-read-preflight`, and fails unless the running API can construct a real SAP executor from the configured endpoint, client, credential reference, and environment-injected username/password. It must not be used to pass plaintext passwords or API keys through the shell command.

After local rehearsal, restore safe mock mode with:

```bash
PHASE4_SAP_SYSTEM_KEY=s4-dev-300 \
PHASE4_RESET_MOCK=true \
npm run phase4:configure:sap-real-ready
```

When the read preflight and `/sap-health` both show real readiness, run the approved non-commit read/simulation smoke sequence:

```bash
PHASE4_REAL_READ_SMOKE_FILE=/tmp/phase4-real-read-smoke.json \
npm run phase4:real-smoke:read
```

This command refuses to run unless:

- `GET /platform-config/sap-read-preflight` returns `executionMode = real-ready`
- `GET /sap-health` returns `status = healthy`
- the SAP health check has executed the fixed safe ping path
- selected smoke options are backend-approved, real-mode allowed, read/simulation intent, and non-commit

The first-version approved sequence is:

1. `query_payment_status`
2. `simulate_goods_receipt`

To run only one tool:

```bash
PHASE4_REAL_READ_SMOKE_TOOLS=query_payment_status \
npm run phase4:real-smoke:read
```

Do not use this command for PR/PO/GR posting/IV/Payment proposal write validation. Those must go through `POST /sap-write-validation` with explicit acknowledgement after `/sap-write-preflight` passes.

To export safe editable sample inputs for every first-version Business Tool:

```bash
npm run phase4:tool-inputs:export
```

This writes `docs/sap/phase4-tool-inputs/` with one `*.sample.json` file per Tool plus a manifest. The generated files are intended for mock IO checks, read/simulation smoke preparation, and reviewed write validation input editing. They do not contain credentials, raw SOAP/XML, or raw SAP function selectors.

To verify that every exported sample can run through the Business Tool IO contract:

```bash
npm run phase4:tool-io:samples
```

Optional report output:

```bash
PHASE4_TOOL_IO_SAMPLES_JSON_FILE=/tmp/phase4-tool-io-samples.json \
PHASE4_TOOL_IO_SAMPLES_MARKDOWN_FILE=/tmp/phase4-tool-io-samples.md \
npm run phase4:tool-io:samples
```

This remains a mock IO contract check. It proves the Agent-facing Tool wrapper, required-field check, safe output shape, and sample input file are aligned before real DEV/Sandbox smoke starts.

The reviewed local baseline currently requires:

- PO input: vendor, material, quantity, plant, and delivery date; the internal mapping supplies header/item change indicators and a delivery schedule.
- GR input: PO number, material, quantity, plant, and storage location; the internal mapping supplies posting/document dates, PO item, movement type `101`, and purchase-order movement indicator.
- IV input: invoice number, PO number, amount, currency, quantity, and unit; the internal mapping supplies the PO item and invoice item amount reference.

These are implementation baselines, not proof of compatibility with every company SAP system. SAP Basis and the functional owner must validate field names, mandatory customizing, authorization, and returned structures in each selected S/4HANA 1709/2021 DEV/Sandbox client.

To audit whether Phase 4 is actually complete against the exit criteria:

```bash
npm run phase4:completion:audit
```

The completion audit also calls `GET /sap-evidence-store-health`; the persistence criterion passes only when the database and evidence schema are reachable.

Optional strict gate and report output:

```bash
PHASE4_COMPLETION_AUDIT_STRICT=true \
PHASE4_COMPLETION_AUDIT_JSON_FILE=/tmp/phase4-completion-audit.json \
PHASE4_COMPLETION_AUDIT_MARKDOWN_FILE=/tmp/phase4-completion-audit.md \
npm run phase4:completion:audit
```

This command does not write to SAP. It checks real SAP health, read preflight, Tool IO contracts, reviewed Tool evidence, persistent evidence storage, non-production target, real executor readiness, payment boundary, and handoff status. It should stay `not-complete` until real DEV/Sandbox evidence is present.

For controlled DEV/Sandbox write validation, prepare a reviewed input JSON file and run:

```bash
PHASE4_WRITE_TOOL=create_purchase_requisition \
PHASE4_WRITE_INPUT_FILE=docs/sap/phase4-tool-inputs/create_purchase_requisition.sample.json \
PHASE4_WRITE_ACK=DEV_SANDBOX_WRITE_VALIDATION \
PHASE4_WRITE_VALIDATION_FILE=/tmp/phase4-pr-write-validation.json \
npm run phase4:real-write:validate
```

This command refuses to run unless:

- `PHASE4_WRITE_TOOL` is explicitly set to a registered write-intent Business Tool
- `PHASE4_WRITE_INPUT_FILE` contains a JSON input object or one exported `*.sample.json` wrapper with an `input` object
- `PHASE4_WRITE_ACK = DEV_SANDBOX_WRITE_VALIDATION`
- `/sap-write-preflight` marks the selected Business Tool `readyForRealWrite = true`
- the active SAP target is non-production, real mode, write-enabled, executor-ready, and allowlisted
- payment execution remains disabled

The command never accepts raw BAPI/RFC names, raw `/sap/bc/soap/rfc`, SOAP/XML, passwords, API keys, tokens, or Authorization headers in the input or report.

To import a reviewed evidence file before checking the report:

```bash
PHASE4_EVIDENCE_FILE=docs/sap/phase4-reviewed-evidence.sample.json npm run phase4:handoff:smoke
```

`docs/sap/phase4-reviewed-evidence.sample.json` is a format example only. Replace it with real DEV/Sandbox evidence reviewed by SAP/business owners before using it for Phase 4 sign-off.

To also write a Markdown handoff artifact:

```bash
PHASE4_EVIDENCE_FILE=docs/sap/phase4-reviewed-evidence.sample.json \
PHASE4_HANDOFF_MARKDOWN_FILE=/tmp/phase4-handoff.md \
npm run phase4:handoff:smoke
```

Do not commit real handoff artifacts if they contain internal system names, document numbers, or reviewer identities that should stay inside the company.

For local developer rehearsal only:

```bash
PHASE4_USE_SAMPLE_EVIDENCE=true npm run phase4:handoff:smoke
```

The smoke script still requires the handoff report to pass all gates. In local memory mode it should remain `not-ready` because evidence is not durable. DEV/Sandbox handoff should run with `SAP_SMOKE_EVIDENCE_STORE=prisma` or another approved persistent evidence store.

Request:

```json
{
  "agentKey": "procure-flow",
  "toolName": "query_payment_status",
  "input": {
    "vendor": "100012",
    "proposalId": "PAY-PROP-2026-0001"
  }
}
```

Required header:

```text
x-sap-agent-role: admin
```

This endpoint is only for DEV/Sandbox validation and platform administrators. It must:

- resolve tools through the Business Tool Registry
- execute only backend-approved smoke scenarios
- limit real SAP smoke execution to read-only Business Tools
- require a ready SAP executor preflight before any real SAP smoke call
- use the currently active SAP/LLM configuration summary
- execute only low/medium-risk tools that do not require confirmation
- reject unknown tool names, including raw `BAPI_*` or `RFC_*` selectors
- return business-oriented result summaries and sanitized execution metadata
- never return raw SOAP/XML, SAP passwords, LLM API keys, bearer tokens, or Authorization headers

High-risk tools such as `post_goods_receipt`, `verify_invoice`, and `create_payment_proposal` must still be validated through the human-confirmation path, not direct smoke execution.

The Web portal exposes this as a Phase 4 Tool Smoke card on `/admin`. The card lists only approved business smoke scenarios such as payment status query and goods receipt simulation; it does not act as a BAPI/RFC selector.

`GET /sap-tool-smoke` returns the latest smoke evidence for administrators. The `/admin` card shows these recent records so DEV/Sandbox validation can be reviewed after each run. Phase 4 evidence uses an evidence store abstraction:

- `SAP_SMOKE_EVIDENCE_STORE=memory` keeps the latest evidence in process memory for local development.
- `SAP_SMOKE_EVIDENCE_STORE=prisma` stores evidence in PostgreSQL through Prisma for Docker/DEV/Sandbox continuity.

The current table stores sanitized evidence JSON only. Later hardening can split this into platform audit and SAP execution tables when retention and reporting needs are finalized.

Each smoke evidence record includes a stable `evidenceId` such as `SMOKE-...`. Use this id when discussing a validation run with SAP Basis, business owners, or support.

`GET /sap-tool-smoke/:evidenceId` returns a single sanitized smoke evidence record for administrator review. The `/admin` history list should open this detail view so a validation run can be reviewed without exposing raw SOAP/XML, credentials, tokens, or arbitrary BAPI/RFC selectors.

Smoke evidence must include the actor from `x-sap-agent-account` when available, falling back only in local mock scenarios. Real DEV/Sandbox validation records should always identify who triggered the Tool smoke.

Smoke evidence should also include a sanitized business input summary and execution duration. Sensitive input fields such as passwords, API keys, tokens, credentials, authorization headers, certificates, and private keys must be counted as redacted but not stored by name or value.

`GET /sap-tool-smoke/options` returns the administrator-safe smoke scenarios derived from the backend Business Tool Registry. The frontend should prefer this API and only fall back to local seed options when the API is unavailable. This keeps the allowed smoke policy in the backend rather than hardcoding SAP validation rules in the Web portal.

Each option includes `validationOrder` plus SAP-facing safety metadata: `sapIntent`, `commitRequired`, and `realModeAllowed`. The backend must sort options by `validationOrder` so administrators start with the lowest-risk read-only validation path before moving to broader ProcureFlow checks. The Web portal may display these fields to explain why a scenario can or cannot be used for real DEV/Sandbox read-only smoke.

`GET /sap-write-preflight` returns an administrator-only readiness summary for write-intent Business Tools. It does not execute SAP. It checks active system mode, executor readiness, `writeEnabled`, production blocking, and the active system allowlist. The Web portal exposes this as a write Tool preflight card on `/admin` so administrators can see which PR/PO/GR/IV/Payment proposal tools are ready for controlled DEV/Sandbox validation.

`POST /sap-write-validation` is the controlled administrator-only endpoint for executing an approved DEV/Sandbox write validation after preflight passes. It requires explicit acknowledgement `DEV_SANDBOX_WRITE_VALIDATION`, runs only Business Tools, records sanitized evidence, and remains blocked for production or direct payment execution.

## Entry Conditions

Before any real SAP Tool smoke:

- Administrator is logged in.
- Active SAP environment is DEV or Sandbox, not production.
- `/admin` shows the target SAP system/client and saves changes through the backend platform configuration API.
- `npm run phase4:configure:sap-real-ready` has been run against the target API, or the equivalent `/platform-config` update has been performed through the admin UI.
- `/admin` SAP read-only Tool preflight passes for the target Tool, starting with `query_payment_status`.
- `/admin` SAP write Tool preflight shows no blockers for the selected DEV/Sandbox write Tool before any write validation is attempted.
- `useMockTools = false` only for the validated DEV/Sandbox system.
- `paymentExecutionEnabled = false`.
- The mapped SAP function for the selected Business Tool is present in the active SAP system `allowedBapis` allowlist.
- `POST /platform-config/test-connections` returns:

```text
executionMode = real-ready
executorReady = true
```

- Credentials are provided through secret reference or the local non-production env bridge.
- No plaintext SAP password, LLM API key, token, or Authorization header is shown in frontend/API/logs.
- For direct Tool smoke, the caller uses `POST /sap-tool-smoke` with administrator role and an approved Business Tool name.
- For write Tool validation, the caller uses `POST /sap-write-validation` only after `/sap-write-preflight` has no blockers for the selected Tool.
- For externally produced DEV/Sandbox evidence, the caller uses `POST /sap-phase4-evidence/import` only after the evidence has been reviewed and sanitized.

`GET /platform-config/sap-read-preflight` is the administrator-safe preflight endpoint for the first real read-only Tool validation. It does not execute SAP. It checks:

- mock mode is disabled for the active SAP system
- endpoint, SOAP/RFC path, and client are configured
- credential reference exists
- local credential env bridge contains username/password variables
- SAP executor can be created
- real payment execution remains disabled

The endpoint returns credential environment variable names only. It must never return SAP passwords, tokens, raw XML, or arbitrary BAPI/RFC selectors.

When the active SAP system is in real mode and the executor is not ready, `POST /sap-tool-smoke` must reject the request before executing the Tool. It should not create a failed smoke evidence row for an avoidable preflight failure.

When the executor is ready but the selected Tool maps to a SAP function that is not in `allowedBapis`, the Tool must return a controlled business error and must not call SAP. This protects DEV/Sandbox validation from becoming an arbitrary RFC/BAPI launcher.

`GET /sap-write-preflight` should be used before any write Tool validation. It must not expose mapped SAP function names in its response; administrators see only business Tool names and blocker reasons.

`POST /sap-write-validation` must reject requests that are still in mock mode, production, write-disabled, executor-missing, missing acknowledgement, missing required input, or outside the active system allowlist.

## Tool Validation Order

| Order | Business Tool | SAP Mapping Direction | Risk | Commit | Validation Goal |
| --- | --- | --- | --- | --- | --- |
| 1 | `query_payment_status` | company status RFC/report wrapper | low | no | prove auth, endpoint, XML envelope, and RETURN parsing without write |
| 2 | `simulate_goods_receipt` | `BAPI_GOODSMVT_CREATE` simulation/test path | medium | no | prove GR payload shape and SAP business validation without commit |
| 3 | `create_purchase_requisition` | `BAPI_REQUISITION_CREATE` or confirmed system RFC | medium | yes after success | first controlled DEV/Sandbox write smoke |
| 4 | `create_purchase_order` | `BAPI_PO_CREATE1` | medium | yes after success | create PO from confirmed PR-like input |
| 5 | `post_goods_receipt` | `BAPI_GOODSMVT_CREATE` | high | yes after success | post GR only after human confirmation |
| 6 | `verify_invoice` | `BAPI_INCOMINGINVOICE_CREATE` or company IV/park invoice RFC | high | yes after success if posting | validate three-way match and invoice result handling |
| 7 | `create_payment_proposal` | payment proposal wrapper only | high | no direct payment commit | generate proposal/status only, no real payment execution |

## Per-Tool Smoke Evidence

Record the following for each Tool:

- SAP system key and client
- SAP version
- user/account label or technical user reference
- Business Tool name
- mapped SAP function/module name
- input summary with sensitive fields redacted
- whether human confirmation was required
- SAP HTTP status
- normalized SAP `RETURN`
- document/proposal/status number if created
- commit attempted: yes/no
- commit result if attempted
- frontend user-facing message
- rollback or compensation notes

For `simulate_goods_receipt`, real DEV/Sandbox smoke must call `BAPI_GOODSMVT_CREATE` only with `TESTRUN = X`, must not call `BAPI_TRANSACTION_COMMIT`, and must not create a material document. The validation result is a SAP business check of the GR payload, not an inventory posting.

## Commit Result Handling

For write Tools with `commit = true`, the platform must treat the business BAPI result and transaction commit as one controlled execution:

- If the business BAPI returns `E` or `A` in `RETURN`, do not call `BAPI_TRANSACTION_COMMIT`.
- If the business BAPI succeeds and `BAPI_TRANSACTION_COMMIT` returns `E` or `A`, return the Tool result as `success = false` and include a user-readable commit error message.
- If the business BAPI succeeds but the commit HTTP/SOAP call fails, return the Tool result as `success = false` with a manual SAP verification instruction.
- Preserve the original business document number when available, because SAP Basis or the business owner may need it for follow-up checks.
- Do not expose raw SOAP/XML, Authorization headers, passwords, tokens, or API keys in commit failure output.
- Commit failure evidence must be reviewed before retrying, because retrying a write Tool can create duplicate or inconsistent SAP documents.

## Stop Conditions

Stop Phase 4 execution and keep the process in `Error` when:

- executor readiness is not `real-ready`
- SAP returns `E` or `A` in `RETURN`
- `BAPI_TRANSACTION_COMMIT` returns `E` or `A`
- commit cannot be reached after a business BAPI success
- network timeout occurs
- required master data is missing
- user mapping or authorization is unclear
- write is attempted on production
- payment execution is requested instead of proposal/status

## Completion Criteria

Phase 4 is complete only when approved DEV/Sandbox smoke evidence exists for the selected MVP Tools and the release checklist confirms:

- no raw BAPI/RFC selector is exposed to users or Agents
- every real SAP call is behind a Business Tool
- every first-version Business Tool has readiness evidence from platform execution or reviewed evidence import
- readiness and handoff evidence matches the active SAP system key and client
- DEV/Sandbox handoff evidence is stored in a persistent evidence store, preferably PostgreSQL through `SAP_SMOKE_EVIDENCE_STORE=prisma`
- active SAP target has mock tools disabled and the SAP executor is real-ready
- `GET /sap-phase4-handoff-report` returns `ready-for-review`
- write Tools commit only after SAP business success
- commit failures are returned as readable Tool failures and require manual SAP verification
- SAP errors are translated into readable process errors
- audit events record actor, stage, Tool, system/client, RETURN, and next action
