# SAP Agent API Reference: `/sap/bc/soap/rfc`

## Purpose

This reference summarizes the WeChat article about using SAP's built-in `/sap/bc/soap/rfc` endpoint as a lightweight integration path for AI Agents.

The key idea: an Agent does not always need Java JCo, custom REST wrappers, or OData to call SAP. In S/4HANA On-Prem and ECC-style landscapes, `/sap/bc/soap/rfc` can expose RFC-enabled function modules through standard `HTTPS + SOAP`.

Source: <https://mp.weixin.qq.com/s/WYpssOV_CKadA85sIJhjYw?scene=334>

## Why It Matters For SAP Agents

- Python, JavaScript, Go, and other modern Agent stacks can call SAP with normal HTTP clients.
- No JVM, SAP JCo jar, native library, or RFC port `33xx` is required on the Agent side.
- The endpoint can call RFC-enabled BAPIs such as purchase order, goods movement, inventory, and finance functions.
- It is especially useful for quick prototypes, single-user automation, AI tools, and cloud/container-friendly services.

## Endpoint

```text
POST https://<sap-host>/sap/bc/soap/rfc?sap-client=<client>
```

The SICF service must be active in SAP. Use HTTPS and a restricted SAP user or mapped user identity.

## Request Shape

```xml
<?xml version="1.0" encoding="UTF-8"?>
<SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
  <SOAP-ENV:Body>
    <BAPI_FUNCTION_NAME xmlns="urn:sap-com:document:sap:rfc:functions">
      <!-- BAPI input payload -->
    </BAPI_FUNCTION_NAME>
  </SOAP-ENV:Body>
</SOAP-ENV:Envelope>
```

Headers:

```text
Content-Type: text/xml; charset=utf-8
SOAPAction: BAPI_FUNCTION_NAME
```

## Example: Goods Receipt

Business action:

```text
PO 4500001234 received material HT-1000, quantity 5, plant 1000, storage location 0001.
```

Likely SAP function:

```text
BAPI_GOODSMVT_CREATE
```

Important fields:

```text
GOODSMVT_HEADER.PSTNG_DATE
GOODSMVT_HEADER.DOC_DATE
GOODSMVT_CODE = 01
GOODSMVT_ITEM.item.MOVE_TYPE = 101
GOODSMVT_ITEM.item.PO_NUMBER
GOODSMVT_ITEM.item.PO_ITEM
GOODSMVT_ITEM.item.MATERIAL
GOODSMVT_ITEM.item.PLANT
GOODSMVT_ITEM.item.STGE_LOC
GOODSMVT_ITEM.item.ENTRY_QNT
```

For write BAPIs, successful execution must be followed by:

```text
BAPI_TRANSACTION_COMMIT
```

with:

```xml
<WAIT>X</WAIT>
```

## Agent Tool Design Implications

Do not expose raw BAPIs directly to the Agent. Wrap them as business tools:

```text
create_purchase_requisition
create_purchase_order
simulate_goods_receipt
post_goods_receipt
verify_invoice
create_payment_proposal
query_payment_status
```

Each tool should standardize:

- input schema
- validation result
- human confirmation requirement
- SAP function mapping
- SAP RETURN messages
- commit behavior
- audit log payload

## Risks And Guardrails

- `/sap/bc/soap/rfc` is not a replacement for JCo in high-throughput, IDoc, tRFC/qRFC, or SAP callback scenarios.
- XML serialization is slower than JCo's binary protocol.
- No built-in JCo-style connection pooling.
- Every write action needs explicit transaction handling.
- Agent code must not decide SAP permissions by itself.
- High-risk actions such as GR, IV, and payment proposal should require human confirmation in the first version.

## Recommended First-Version Usage

Use `/sap/bc/soap/rfc` as the SAP transport layer for DEV/Sandbox validation:

```text
AI Web Portal
→ ProcureFlow Agent
→ Business Tool
→ SAP RFC/SOAP Client
→ /sap/bc/soap/rfc
→ SAP BAPI/RFC
```

Keep SOAP/XML logic isolated in a single client module so future SAP interface changes do not leak into Agent prompts or frontend code.
