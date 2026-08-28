# Roles And Access Control

## Summary

The current implementation uses a mock-first login model with two platform roles. It is not a production SSO implementation yet, but it defines the product permission boundary that later SSO, LDAP, or SAP user mapping should preserve.

## Mock Users

| User | Domain Account | Role | Purpose |
| --- | --- | --- | --- |
| Platform Admin | `corp\platform.admin` | `admin` | Maintains SAP/LLM configuration, platform capability governance, Phase 4 integration readiness |
| Procurement User | `corp\procure.user` | `user` | Uses ProcureFlow, creates processes, confirms business checkpoints, views SAP results |

## Role Permissions

### Administrator

Admins can access:

- `/`
- `/agents/procure-flow`
- `/processes`
- `/admin`
- `/admin/platform-capabilities`
- `/sap-results/:id`

Admins can perform:

- create and view Agent processes
- confirm human checkpoints
- activate SAP DEV/TEST/PROD configuration summaries
- activate LLM Provider/model summaries
- test platform connection summaries
- view Agent Registry, Skill Registry, Memory Policy, MCP Adapter, and Business Tool boundary
- prepare DEV/Sandbox SAP integration

### Ordinary User

Ordinary users can access:

- `/`
- `/agents/procure-flow`
- `/processes`
- `/sap-results/:id`

Ordinary users can perform:

- create ProcureFlow processes
- continue PR/PO/GR/IV/Payment proposal/status mock flow
- confirm assigned human checkpoints
- view business-friendly SAP result summaries

Ordinary users cannot access:

- `/admin`
- `/admin/platform-capabilities`
- SAP/LLM configuration switching
- Memory/Skill/MCP governance pages
- raw SAP Tool execution controls

## Runtime Enforcement

The current Web app stores a lightweight mock session in local storage and a role cookie:

```text
sap-agent-platform.session
sap-agent-session=admin | user
```

The cookie is used by Next middleware to prevent ordinary users from opening admin routes. The frontend also hides admin navigation and quick links for ordinary users.

Backend admin APIs require:

```text
x-sap-agent-role: admin
```

This applies to:

- `GET /platform-config`
- `POST /platform-config/test-connections`
- `POST /platform-config/sap-systems/:systemKey/activate`
- `POST /platform-config/llm-providers/:providerKey/activate`
- `GET /platform-capabilities`
- `GET /platform-capabilities/skills`
- `GET /platform-capabilities/mcp`
- `GET /platform-capabilities/memory-policy`

Business process APIs remain available to both roles:

- `POST /agent-processes`
- `GET /agent-processes`
- `GET /agent-processes/:id`
- `POST /agent-processes/:id/advance`
- `POST /agent-processes/:id/confirm`

## Production Direction

The mock login must be replaced before production use. The replacement should keep the same role boundary:

```text
Company SSO / domain identity
-> platform role mapping
-> optional SAP user mapping
-> deterministic authorization check
-> human confirmation
-> audited SAP Tool execution
```

LLM prompts, Memory, Skills, and MCP adapters must not grant or bypass these permissions.
