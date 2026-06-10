# Platform System Configuration

## Summary

System configuration is a platform-level capability. It covers SAP system connections and internal LLM provider configuration. Business users should not maintain these settings; platform administrators, SAP Basis, IT operations, and security owners manage them.

The platform stores displayable metadata and secret references. It must not store or render raw passwords, API keys, tokens, private keys, or complete certificates in the frontend.

## Configuration Areas

### SAP Systems

SAP system configuration defines which SAP landscape the platform can call through `/sap/bc/soap/rfc`.

Phase 3 frontend/API mock includes three maintainable SAP environments:

| systemKey | Display | Environment | Client | Default Policy |
| --- | --- | --- | --- | --- |
| `s4-dev-300` | `S/4HANA DEV 300` | development | `300` | mock tools on, write disabled |
| `s4-test-600` | `S/4HANA TEST 600` | test | `600` | mock tools on, write disabled |
| `s4-prod-800` | `S/4HANA PROD 800` | production | `800` | mock tools on, write disabled, payment execution disabled |

Admins can switch the active SAP environment. New Agent processes copy the active SAP summary into process context so users can see which system/client a flow is using.

Displayable metadata:

- `systemKey`
- `displayName`
- `environment`
- `sapVersion`
- `systemId`
- `client`
- `baseUrl` or host
- `soapRfcPath`
- `isActive`
- `writeEnabled`
- `paymentExecutionEnabled`
- `useMockTools`
- `allowedFunctionModules`
- `defaultForAgentKeys`
- `lastHealthCheckStatus`
- `lastHealthCheckAt`
- `ownerTeam`
- `notes`

Secret references:

- `credentialRef`
- `accountLabel`
- `secretProvider`
- `authType`
- `certificateRef`

Frontend may show:

```text
凭证状态：已配置
凭证来源：company-secret-manager
账号标识：SAP_DEV_AGENT
凭证引用：sap-s4-dev-300-agent-user
最后校验：2026-06-08 10:30
```

Frontend must not show:

```text
password
token
完整 Authorization header
私钥
完整证书内容
```

### Internal LLM Providers

Internal LLM configuration defines which model provider the Agent runtime can use for intent understanding, field extraction, follow-up questions, and explanations.

Phase 3 frontend/API mock reserves two provider formats:

| llmProviderKey | Provider Type | Config Fields |
| --- | --- | --- |
| `openai-compatible-default` | `openai-compatible` | base URL, API key secret reference, model name, model options |
| `anthropic-compatible-default` | `anthropic-compatible` | base URL, API key secret reference, model name, model options |

Admins can select the active provider and enter the current model name. Model names are configurable values, not hard-coded production recommendations.

Displayable metadata:

- `llmProviderKey`
- `displayName`
- `environment`
- `providerType`
- `baseUrl`
- `modelName`
- `apiVersion`
- `isActive`
- `defaultForAgentKeys`
- `allowedUseCases`
- `dataPolicy`
- `lastHealthCheckStatus`
- `lastHealthCheckAt`
- `ownerTeam`
- `notes`

Secret references:

- `apiKeyRef`
- `secretProvider`
- `clientCredentialRef`
- `certificateRef`

Frontend may show:

```text
API Key 状态：已配置
凭证来源：company-secret-manager
凭证引用：internal-llm-procure-flow-key
模型：company-llm-prod
最后校验：2026-06-08 10:30
```

Frontend must not show:

```text
apiKey
bearer token
client secret
完整 Authorization header
```

## Admin Routes

Target frontend routes:

```text
/admin
/admin/sap-systems
/admin/sap-systems/:id
/admin/sap-systems/:id/test-connection
/admin/sap-systems/:id/audit
/admin/llm-providers
/admin/llm-providers/:id
/admin/llm-providers/:id/test-connection
/admin/llm-providers/:id/audit
```

These routes are for administrators only. Business users see only connection summaries such as current SAP system, mock mode, and LLM provider status.

## API Targets

SAP configuration API:

```text
GET    /admin/sap-systems
POST   /admin/sap-systems
GET    /admin/sap-systems/:id
PATCH  /admin/sap-systems/:id
POST   /admin/sap-systems/:id/test-connection
GET    /admin/sap-systems/:id/audit
```

LLM provider configuration API:

```text
GET    /admin/llm-providers
POST   /admin/llm-providers
GET    /admin/llm-providers/:id
PATCH  /admin/llm-providers/:id
POST   /admin/llm-providers/:id/test-connection
GET    /admin/llm-providers/:id/audit
```

Current platform configuration endpoints:

```text
GET  /platform-config
POST /platform-config/test-connections
POST /platform-config/sap-systems/:systemKey/activate
POST /platform-config/llm-providers/:providerKey/activate
```

`GET /platform-config` returns the active SAP/LLM summaries plus `sapSystems[]`, `llmProviders[]`, `activeSapSystemKey`, and `activeLlmProviderKey`.

Future process creation can reference configured systems explicitly:

```json
{
  "agentKey": "procure-flow",
  "message": "创建一张采购申请",
  "sapSystemKey": "s4-dev-300",
  "llmProviderKey": "openai-compatible-default"
}
```

If keys are omitted, the backend uses the active platform configuration, then later can refine selection by environment, Agent policy, and user permission.

## Health Checks

SAP connection tests should check:

- network reachability
- authentication
- `/sap/bc/soap/rfc` availability
- SAP client validity
- allowed function module probing when safe
- write capability status without performing business writes

LLM provider tests should check:

- endpoint reachability
- API key validity through secret reference
- model availability
- minimal completion or structured output test
- latency and error summary
- data policy compatibility

## Security Rules

- Store secret references, not raw secrets.
- Do not return secrets from API responses.
- Mask sensitive config values in logs.
- Record audit events for create, update, test, enable, disable, and secret reference changes.
- Production SAP `writeEnabled` defaults to false.
- `paymentExecutionEnabled` remains false for the current product scope.
- LLM provider usage must follow `docs/security/llm-data-policy.md`.
- SAP and LLM connection tests must not leak credential material into frontend or logs.

## Audit Questions To Answer

For SAP:

```text
Which user changed which SAP system config?
Which process used which SAP system/client?
Which Tool called which function mapping?
Was write enabled at execution time?
What did SAP RETURN?
Who confirmed the high-risk action?
```

For LLM:

```text
Which process used which LLM provider/model?
Which prompt version was used?
Was output validated before state changes?
Which secret reference was active?
Was raw prompt/response retained?
```
