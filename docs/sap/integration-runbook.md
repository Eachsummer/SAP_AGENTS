# SAP Integration Runbook

## Summary

This runbook captures the target setup and validation steps for connecting SAP Agent Platform business tools to S/4HANA On-Prem through `/sap/bc/soap/rfc`. ProcureFlow is the first validated business agent.

## DEV/Sandbox Setup Checklist

- Confirm target SAP client, host, and `/sap/bc/soap/rfc` endpoint.
- Confirm SICF service activation and network reachability.
- Confirm authentication mode for DEV/Sandbox.
- Confirm the SAP user or technical user has the minimum permissions required for selected BAPI/RFC calls.
- Validate each Business Tool mapping in DEV before enabling automated execution.

## Validation Checklist

- SOAP request reaches SAP and returns a parseable response.
- SAP `RETURN` messages are normalized into type, id/code, message, source, and timestamp.
- HTTP success is not treated as business success without checking `RETURN`.
- Write BAPIs commit only after successful business result.
- Failed write attempts do not call commit.
- Raw XML is available only in developer diagnostics if explicitly enabled and masked.

## Open Items

- Confirm PR BAPI/RFC mapping for each S/4HANA 1709/2021 system.
- Confirm IV mapping and invoice parking versus posting behavior.
- Confirm payment proposal integration approach.
- Confirm SAP user mapping and authorization model.
