# SAP Landscape

## Summary

This document records the SAP system landscape needed for `/sap/bc/soap/rfc` validation. Current assumptions are S/4HANA On-Prem with three 1709 systems and one 2021 system.

## Landscape Inventory

| System | Version | Purpose | Client | Endpoint owner | Write validation |
| --- | --- | --- | --- | --- | --- |
| S4-1709-A | 1709 | DEV or Sandbox validation | recorded by SAP Basis | SAP Basis | disabled until approved |
| S4-1709-B | 1709 | DEV or Sandbox validation | recorded by SAP Basis | SAP Basis | disabled until approved |
| S4-1709-C | 1709 | DEV or Sandbox validation | recorded by SAP Basis | SAP Basis | disabled until approved |
| S4-2021-A | 2021 | DEV or Sandbox validation | recorded by SAP Basis | SAP Basis | disabled until approved |

## Required SAP Details

For each system, collect:

- base URL
- client
- authentication method
- service activation status for `/sap/bc/soap/rfc`
- allowed function modules
- network allowlist requirements
- test user or technical user policy
- maximum allowed write scope

## Function Validation

Each BAPI/RFC mapping must be validated per system version. ProcureFlow candidates include:

- PR creation mapping
- PO creation mapping
- `BAPI_GOODSMVT_CREATE` for GR
- invoice verification mapping
- payment proposal/status mapping
- `BAPI_TRANSACTION_COMMIT` behavior for write success

## Production Boundary

Production SAP systems are not in scope until security, authorization, rollback, audit, and process-owner approval are complete.

