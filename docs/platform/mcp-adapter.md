# MCP Adapter

## Summary

MCP support is an integration protocol capability for the SAP Agent Platform. It does not replace the platform security boundary.

The platform can support MCP in two directions:

- `MCP Client Adapter`: the platform calls approved external MCP tools.
- `MCP Server Adapter`: the platform exposes safe Agent or platform capabilities to approved enterprise AI clients.

In both directions, MCP must follow the same Business Tool, permission, human confirmation, audit, and secret-management rules as the normal Web/API path.

## Supported Surfaces

Allowed MCP surfaces:

- approved Business Tools by business action name
- platform configuration summaries without secrets
- process query summaries
- audit query summaries for authorized roles
- domain knowledge lookup after data classification

Forbidden MCP surfaces:

- arbitrary BAPI/RFC selector
- raw `/sap/bc/soap/rfc` invocation
- raw SOAP/XML generation
- SAP password, LLM API key, bearer token, or authorization header
- direct payment execution
- approval or authorization decisions made only by prompt output

## SAP MCP Boundary

If a SAP MCP connector is introduced later, it must fit inside the existing boundary:

```mermaid
flowchart LR
  Agent[Agent Runtime] --> Tool[Business Tool]
  Tool --> Adapter[MCP Adapter]
  Adapter --> Client[sap-rfc.client.ts or approved SAP MCP]
  Client --> SAP[(S/4HANA)]
```

The MCP connector may be a transport adapter. It must not become a new user-facing BAPI launcher.

## MCP Server Tool Listing

The platform may expose MCP tool descriptors only after filtering:

```text
Business Tool Registry
-> agentKey filter
-> policy filter
-> raw BAPI/RFC name filter
-> secret redaction
-> MCP descriptor list
```

MCP tool descriptors should show business meaning, risk level, and required confirmation policy. They should not show internal credentials or raw SAP XML.

## MCP Client Calls

When the platform calls external MCP tools:

- calls must be scoped by `agentKey`, user identity, and process id
- returned content must go through memory/data classification before LLM use
- write-like actions must still go through Business Tool `check` and `execute`
- failures must produce audit events and user-facing explanations

## Code Skeleton

The current lightweight skeleton lives in:

```text
apps/api/src/platform/mcp/
```

It supports safe MCP tool descriptor listing and excludes raw BAPI/RFC-like tool names.

## Non-Negotiable Rules

- MCP must not expose naked BAPI/RFC selection.
- MCP must not bypass SAP Business Tool Registry.
- MCP must not bypass human confirmation.
- MCP must not return raw secrets.
- MCP is an adapter, not a new authority layer.
