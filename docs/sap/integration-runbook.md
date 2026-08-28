# SAP Integration Runbook

## Summary

This runbook captures the target setup and validation steps for connecting SAP Agent Platform business tools to S/4HANA On-Prem through `/sap/bc/soap/rfc`. ProcureFlow is the first validated business agent.

## DEV/Sandbox Setup Checklist

Before disabling Mock Tools, replace every checked-in placeholder. The administrator and SAP Basis must provide:

- a reachable non-production SAP Base URL that is not an `example` placeholder
- the correct Client and `/sap/bc/soap/rfc` SICF path
- a non-mock `credentialRef`, for example `secret:sap-s4-dev-300`
- the environment-variable bridge names returned by `GET /platform-config/sap-read-preflight`
- an approved allowlist for the mapped functions required by the selected Business Tools

The executor factory rejects placeholder endpoints and mock credential references. Do not bypass this check in prompts, frontend state, or Tool code.

- Confirm target SAP client, host, and `/sap/bc/soap/rfc` endpoint.
- Confirm SICF service activation and network reachability.
- Confirm authentication mode for DEV/Sandbox.
- Confirm the SAP user or technical user has the minimum permissions required for selected BAPI/RFC calls.
- Validate each Business Tool mapping in DEV before enabling automated execution.

## Validation Checklist

- Run `/sap-tool-io-test` for each Business Tool first to verify business input/output shape without SAP calls.
- Run `GET /sap-health` as an administrator before any Business Tool smoke.
- In mock mode, confirm `/sap-health` reports `status = mock` and does not execute SAP.
- In DEV/Sandbox real mode, confirm `/sap-health` reports `status = healthy` after the fixed safe SOAP/RFC ping.
- Confirm `/sap-health` does not expose raw credentials, Authorization headers, raw XML, or arbitrary BAPI/RFC selectors.
- Run `GET /sap-write-preflight` before any write Tool validation. Confirm it reports no blockers for the selected DEV/Sandbox Business Tool.
- Confirm `/sap-write-preflight` shows only business Tool names and does not expose mapped BAPI/RFC function names.
- Use `POST /sap-write-validation` only for approved DEV/Sandbox write checks after preflight passes and the administrator provides `DEV_SANDBOX_WRITE_VALIDATION`.
- Confirm write validation evidence is sanitized and does not expose raw SOAP/XML, credentials, or arbitrary SAP function selectors.
- Use `POST /sap-phase4-evidence/import` when a reviewed DEV/Sandbox validation was produced outside the platform, such as SAP GUI, SAP Basis scripts, or a controlled manual sandbox run.
- Confirm imported evidence appears in `GET /sap-phase4-readiness` with an `IMPORT-...` evidence id and still references only the Business Tool name, not raw BAPI/RFC selectors.
- SOAP request reaches SAP and returns a parseable response.
- SAP `RETURN` messages are normalized into type, id/code, message, source, and timestamp.
- HTTP success is not treated as business success without checking `RETURN`.
- Write BAPIs commit only after successful business result.
- Failed write attempts do not call commit.
- Commit `RETURN` is checked. Commit `E` or `A` turns the whole Tool execution into a readable business failure.
- Commit HTTP/SOAP failure after a business BAPI success requires manual SAP verification before retry.
- Raw XML is available only in developer diagnostics if explicitly enabled and masked.

## Open Items

- Confirm PR BAPI/RFC mapping for each S/4HANA 1709/2021 system.
- Confirm IV mapping and invoice parking versus posting behavior.
- Confirm payment proposal integration approach.
- Confirm SAP user mapping and authorization model.
