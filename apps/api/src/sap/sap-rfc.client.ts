import { XMLBuilder, XMLParser } from "fast-xml-parser";
import type { SapActionResult, SapReturnMessage } from "@sap-agents/shared";

type SapRfcClientOptions = {
  endpoint: string;
  client: string;
  username?: string;
  password?: string;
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
    const response = await this.post(params.functionName, this.buildEnvelope(params.functionName, params.payload));
    const parsed = this.parseResponse(params.functionName, response);

    if (params.commit && parsed.success) {
      await this.post("BAPI_TRANSACTION_COMMIT", this.buildEnvelope("BAPI_TRANSACTION_COMMIT", { WAIT: "X" }));
    }

    return parsed;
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
    const response = findResponseNode(body, `${functionName}.Response`);
    const messages = normalizeReturnMessages(response?.RETURN);
    const hasError = messages.some((message) => message.type === "E" || message.type === "A");
    const documentNumber =
      text(response?.MATERIALDOCUMENT) ??
      text(response?.NUMBER) ??
      text(response?.PURCHASEORDER) ??
      text(response?.INVOICEDOCNUMBER) ??
      text(response?.PROPOSALID);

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
    const response = await fetch(url, { method: "POST", headers, body });
    if (!response.ok) {
      throw new Error(`SAP RFC HTTP ${response.status}`);
    }
    return response.text();
  }
}

function findResponseNode(value: unknown, key: string): Record<string, unknown> {
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  if (record[key] && typeof record[key] === "object") return record[key] as Record<string, unknown>;
  for (const child of Object.values(record)) {
    const found = findResponseNode(child, key);
    if (Object.keys(found).length > 0) return found;
  }
  return {};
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

function text(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return undefined;
}

function inferBusinessObject(functionName: string): SapActionResult["businessObjectType"] {
  if (functionName.includes("GOODSMVT")) return "GR";
  if (functionName.includes("PO_")) return "PO";
  if (functionName.includes("REQUISITION")) return "PR";
  if (functionName.includes("INVOICE")) return "INVOICE";
  return "PAYMENT";
}
