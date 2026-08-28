import { XMLBuilder, XMLParser } from "fast-xml-parser";
import type { SapActionResult, SapReturnMessage } from "@sap-agents/shared";

type SapRfcClientOptions = {
  endpoint: string;
  client: string;
  username?: string;
  password?: string;
  fetchImpl?: typeof fetch;
};

type CallParams = {
  functionName: string;
  payload: Record<string, unknown>;
  commit?: boolean;
};

export class SapRfcClient {
  private readonly parser = new XMLParser({
    ignoreAttributes: false,
    removeNSPrefix: true,
    parseTagValue: false,
    trimValues: true
  });

  private readonly builder = new XMLBuilder({
    ignoreAttributes: false,
    suppressEmptyNode: true,
    format: true
  });

  constructor(private readonly options: SapRfcClientOptions) {}

  async call(params: CallParams): Promise<SapActionResult> {
    let response: string;
    try {
      response = await this.post(params.functionName, this.buildEnvelope(params.functionName, params.payload));
    } catch {
      return {
        success: false,
        businessObjectType: inferBusinessObject(params.functionName),
        messages: [
          {
            type: "E",
            id: "SOAP",
            number: "503",
            message: "SAP SOAP/RFC request failed before a business result was returned"
          }
        ],
        raw: { status: "transport-error" }
      };
    }
    const parsed = this.parseResponse(params.functionName, response);

    if (params.commit && parsed.success) {
      const commitResponse = await this.postCommit(parsed);
      if (typeof commitResponse !== "string") {
        return commitResponse;
      }
      const commitResult = this.parseResponse("BAPI_TRANSACTION_COMMIT", commitResponse);
      if (hasSapError(commitResult.messages)) {
        return {
          ...parsed,
          success: false,
          messages: [
            ...parsed.messages,
            {
              type: "E",
              id: "ZAGENT",
              number: "501",
              message: "SAP transaction commit returned an error after business success"
            },
            ...commitResult.messages
          ],
          raw: {
            business: parsed.raw,
            commit: commitResult.raw
          }
        };
      }
    }

    return parsed;
  }

  private async postCommit(parsed: SapActionResult): Promise<string | SapActionResult> {
    try {
      return await this.post("BAPI_TRANSACTION_COMMIT", this.buildEnvelope("BAPI_TRANSACTION_COMMIT", { WAIT: "X" }));
    } catch {
      return {
        ...parsed,
        success: false,
        messages: [
          ...parsed.messages,
          {
            type: "E",
            id: "ZAGENT",
            number: "502",
            message: "SAP transaction commit failed after business success; manual SAP verification is required"
          }
        ],
        raw: {
          business: parsed.raw,
          commit: { status: "failed" }
        }
      };
    }
  }

  buildEnvelope(functionName: string, payload: Record<string, unknown>): string {
    const body = {
      "SOAP-ENV:Envelope": {
        "@_xmlns:SOAP-ENV": "http://schemas.xmlsoap.org/soap/envelope/",
        "SOAP-ENV:Body": {
          [functionName]: {
            "@_xmlns": "urn:sap-com:document:sap:rfc:functions",
            ...payload
          }
        }
      }
    };
    return `<?xml version="1.0" encoding="UTF-8"?>\n${this.builder.build(body)}`;
  }

  parseResponse(functionName: string, xml: string): SapActionResult {
    const parsed = this.parser.parse(xml);
    const body = parsed?.Envelope?.Body ?? parsed?.["SOAP-ENV:Envelope"]?.["SOAP-ENV:Body"] ?? parsed;
    const fault = findNamedNode(body, "Fault");
    if (fault) {
      const faultText = sanitizeSapFaultMessage(text(fault.faultstring) ?? text(fault.Reason) ?? "SAP gateway fault");
      return {
        success: false,
        businessObjectType: inferBusinessObject(functionName),
        messages: [
          {
            type: "E",
            id: "SOAP",
            number: "500",
            message: `SAP SOAP/RFC returned a fault: ${faultText}`
          }
        ],
        raw: {
          status: "soap-fault",
          faultCode: sanitizeSapFaultMessage(text(fault.faultcode) ?? "unknown")
        }
      };
    }

    const response = findResponseNode(body, [`${functionName}.Response`, `${functionName}Response`]);
    if (!response && functionName !== "BAPI_TRANSACTION_COMMIT") {
      return {
        success: false,
        businessObjectType: inferBusinessObject(functionName),
        messages: [
          {
            type: "E",
            id: "SOAP",
            number: "502",
            message: "SAP SOAP/RFC response did not contain the expected business result"
          }
        ],
        raw: { status: "unexpected-response" }
      };
    }

    const messages = normalizeReturnMessages(response?.RETURN);
    const hasError = messages.some((message) => message.type === "E" || message.type === "A");
    const documentNumber =
      text(response?.MATERIALDOCUMENT) ??
      text(response?.NUMBER) ??
      text(response?.EXPPURCHASEORDER) ??
      text(response?.PURCHASEORDER) ??
      text(response?.INVOICEDOCNUMBER) ??
      text(response?.PROPOSALID) ??
      text(response?.PROPOSAL_ID);

    return {
      success: !hasError,
      businessObjectType: inferBusinessObject(functionName),
      documentNumber,
      documentYear: text(response?.MATDOCUMENTYEAR) ?? text(response?.FISCALYEAR),
      messages,
      raw: response
    };
  }

  private async post(functionName: string, body: string): Promise<string> {
    const headers: Record<string, string> = {
      "content-type": "text/xml; charset=utf-8",
      soapaction: functionName
    };
    if (this.options.username && this.options.password) {
      headers.authorization = `Basic ${Buffer.from(`${this.options.username}:${this.options.password}`).toString("base64")}`;
    }

    const url = `${this.options.endpoint}?sap-client=${encodeURIComponent(this.options.client)}`;
    const response = await (this.options.fetchImpl ?? fetch)(url, { method: "POST", headers, body });
    if (!response.ok) {
      throw new Error(`SAP RFC HTTP ${response.status}`);
    }
    return response.text();
  }
}

function findResponseNode(value: unknown, keys: string[]): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    if (record[key] && typeof record[key] === "object") return record[key] as Record<string, unknown>;
  }
  for (const child of Object.values(record)) {
    const found = findResponseNode(child, keys);
    if (found) return found;
  }
  return undefined;
}

function findNamedNode(value: unknown, key: string): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (record[key] && typeof record[key] === "object") return record[key] as Record<string, unknown>;
  for (const child of Object.values(record)) {
    const found = findNamedNode(child, key);
    if (found) return found;
  }
  return undefined;
}

function normalizeReturnMessages(value: unknown): SapReturnMessage[] {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const rawItems = Array.isArray(record.item) ? record.item : record.item ? [record.item] : [record];
  return rawItems
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      type: text(item.TYPE) ?? "",
      id: text(item.ID),
      number: text(item.NUMBER),
      message: text(item.MESSAGE) ?? ""
    }))
    .filter((message) => message.type || message.message);
}

function hasSapError(messages: SapReturnMessage[]) {
  return messages.some((message) => message.type === "E" || message.type === "A");
}

function text(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return undefined;
}

function sanitizeSapFaultMessage(value: string) {
  return value
    .replace(/https?:\/\/\S+/gi, "[endpoint]")
    .replace(/(password|api.?key|token|authorization|secret)\s*[:=]\s*\S+/gi, "$1=[redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

function inferBusinessObject(functionName: string): SapActionResult["businessObjectType"] {
  if (functionName.includes("GOODSMVT")) return "GR";
  if (functionName.includes("PO_")) return "PO";
  if (functionName.includes("REQUISITION")) return "PR";
  if (functionName.includes("INVOICE")) return "INVOICE";
  return "PAYMENT";
}
