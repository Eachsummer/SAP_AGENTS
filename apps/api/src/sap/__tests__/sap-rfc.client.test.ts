import { describe, expect, it, vi } from "vitest";
import { SapRfcClient } from "../sap-rfc.client.js";

describe("SAP RFC SOAP client", () => {
  it("parses SAP RETURN messages into a standard shape", () => {
    const client = new SapRfcClient({ endpoint: "https://sap.example/sap/bc/soap/rfc", client: "800" });
    const result = client.parseResponse("BAPI_GOODSMVT_CREATE", `<?xml version="1.0"?>
      <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
        <SOAP-ENV:Body>
          <BAPI_GOODSMVT_CREATE.Response xmlns="urn:sap-com:document:sap:rfc:functions">
            <MATERIALDOCUMENT>5000012345</MATERIALDOCUMENT>
            <MATDOCUMENTYEAR>2026</MATDOCUMENTYEAR>
            <RETURN>
              <item><TYPE>S</TYPE><ID>M7</ID><NUMBER>060</NUMBER><MESSAGE>Material document posted</MESSAGE></item>
              <item><TYPE>W</TYPE><ID>ME</ID><NUMBER>083</NUMBER><MESSAGE>Check delivery tolerance</MESSAGE></item>
            </RETURN>
          </BAPI_GOODSMVT_CREATE.Response>
        </SOAP-ENV:Body>
      </SOAP-ENV:Envelope>`);

    expect(result.success).toBe(true);
    expect(result.documentNumber).toBe("5000012345");
    expect(result.documentYear).toBe("2026");
    expect(result.messages).toEqual([
      { type: "S", id: "M7", number: "060", message: "Material document posted" },
      { type: "W", id: "ME", number: "083", message: "Check delivery tolerance" }
    ]);
  });

  it("builds a SOAP envelope for RFC function payloads", () => {
    const client = new SapRfcClient({ endpoint: "https://sap.example/sap/bc/soap/rfc", client: "800" });
    const envelope = client.buildEnvelope("BAPI_TRANSACTION_COMMIT", { WAIT: "X" });

    expect(envelope).toContain("<BAPI_TRANSACTION_COMMIT");
    expect(envelope).toContain("<WAIT>X</WAIT>");
  });

  it("uses injected fetch and commits only after SAP business success", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_GOODSMVT_CREATE.Response xmlns="urn:sap-com:document:sap:rfc:functions">
                <MATERIALDOCUMENT>5000012345</MATERIALDOCUMENT>
                <RETURN><TYPE>S</TYPE><MESSAGE>Posted</MESSAGE></RETURN>
              </BAPI_GOODSMVT_CREATE.Response>
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      )
      .mockResolvedValueOnce(new Response("<ok />"));
    const client = new SapRfcClient({
      endpoint: "https://sap.example/sap/bc/soap/rfc",
      client: "300",
      fetchImpl
    });

    const result = await client.call({ functionName: "BAPI_GOODSMVT_CREATE", payload: {}, commit: true });

    expect(result.success).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://sap.example/sap/bc/soap/rfc?sap-client=300");
    expect(String(fetchImpl.mock.calls[1]?.[1]?.body)).toContain("BAPI_TRANSACTION_COMMIT");
  });

  it("does not commit when the SAP business call returns an error", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(
      new Response(`<?xml version="1.0"?>
        <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
          <SOAP-ENV:Body>
            <BAPI_GOODSMVT_CREATE.Response xmlns="urn:sap-com:document:sap:rfc:functions">
              <RETURN><TYPE>E</TYPE><ID>M7</ID><NUMBER>021</NUMBER><MESSAGE>Posting period is closed</MESSAGE></RETURN>
            </BAPI_GOODSMVT_CREATE.Response>
          </SOAP-ENV:Body>
        </SOAP-ENV:Envelope>`)
    );
    const client = new SapRfcClient({
      endpoint: "https://sap.example/sap/bc/soap/rfc",
      client: "300",
      fetchImpl
    });

    const result = await client.call({ functionName: "BAPI_GOODSMVT_CREATE", payload: {}, commit: true });

    expect(result.success).toBe(false);
    expect(result.messages).toEqual([
      { type: "E", id: "M7", number: "021", message: "Posting period is closed" }
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns a business failure when transaction commit returns an SAP error", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_GOODSMVT_CREATE.Response xmlns="urn:sap-com:document:sap:rfc:functions">
                <MATERIALDOCUMENT>5000012345</MATERIALDOCUMENT>
                <MATDOCUMENTYEAR>2026</MATDOCUMENTYEAR>
                <RETURN><TYPE>S</TYPE><MESSAGE>Posted</MESSAGE></RETURN>
              </BAPI_GOODSMVT_CREATE.Response>
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      )
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_TRANSACTION_COMMIT.Response xmlns="urn:sap-com:document:sap:rfc:functions">
                <RETURN><TYPE>E</TYPE><ID>00</ID><NUMBER>671</NUMBER><MESSAGE>Commit failed</MESSAGE></RETURN>
              </BAPI_TRANSACTION_COMMIT.Response>
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      );
    const client = new SapRfcClient({
      endpoint: "https://sap.example/sap/bc/soap/rfc",
      client: "300",
      fetchImpl
    });

    const result = await client.call({ functionName: "BAPI_GOODSMVT_CREATE", payload: {}, commit: true });

    expect(result.success).toBe(false);
    expect(result.documentNumber).toBe("5000012345");
    expect(result.documentYear).toBe("2026");
    expect(result.messages).toEqual([
      { type: "S", id: undefined, number: undefined, message: "Posted" },
      { type: "E", id: "ZAGENT", number: "501", message: "SAP transaction commit returned an error after business success" },
      { type: "E", id: "00", number: "671", message: "Commit failed" }
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("returns a business failure when transaction commit cannot be reached", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_PO_CREATE1.Response xmlns="urn:sap-com:document:sap:rfc:functions">
                <PURCHASEORDER>4500001234</PURCHASEORDER>
                <RETURN><TYPE>S</TYPE><MESSAGE>Purchase order created</MESSAGE></RETURN>
              </BAPI_PO_CREATE1.Response>
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      )
      .mockResolvedValueOnce(new Response("Gateway timeout", { status: 504 }));
    const client = new SapRfcClient({
      endpoint: "https://sap.example/sap/bc/soap/rfc",
      client: "300",
      fetchImpl
    });

    const result = await client.call({ functionName: "BAPI_PO_CREATE1", payload: {}, commit: true });

    expect(result.success).toBe(false);
    expect(result.documentNumber).toBe("4500001234");
    expect(result.messages).toEqual([
      { type: "S", id: undefined, number: undefined, message: "Purchase order created" },
      { type: "E", id: "ZAGENT", number: "502", message: "SAP transaction commit failed after business success; manual SAP verification is required" }
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("treats an HTTP 200 SOAP fault as a business failure and never commits", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(
      new Response(`<?xml version="1.0"?>
        <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
          <SOAP-ENV:Body>
            <SOAP-ENV:Fault>
              <faultcode>SOAP-ENV:Server</faultcode>
              <faultstring>Function is not permitted for this user</faultstring>
            </SOAP-ENV:Fault>
          </SOAP-ENV:Body>
        </SOAP-ENV:Envelope>`)
    );
    const client = new SapRfcClient({
      endpoint: "https://sap.example/sap/bc/soap/rfc",
      client: "300",
      fetchImpl
    });

    const result = await client.call({ functionName: "BAPI_PO_CREATE1", payload: {}, commit: true });

    expect(result).toMatchObject({
      success: false,
      businessObjectType: "PO",
      messages: [
        expect.objectContaining({
          type: "E",
          id: "SOAP",
          message: "SAP SOAP/RFC returned a fault: Function is not permitted for this user"
        })
      ]
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("normalizes transport failures without exposing endpoint or credentials", async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new Error("connect ECONNREFUSED https://sap.example?password=secret"));
    const client = new SapRfcClient({
      endpoint: "https://sap.example/sap/bc/soap/rfc",
      client: "300",
      username: "SAP_AGENT",
      password: "secret",
      fetchImpl
    });

    const result = await client.call({ functionName: "BAPI_PO_CREATE1", payload: {}, commit: true });

    expect(result).toMatchObject({
      success: false,
      businessObjectType: "PO",
      messages: [
        expect.objectContaining({
          type: "E",
          id: "SOAP",
          number: "503",
          message: "SAP SOAP/RFC request failed before a business result was returned"
        })
      ]
    });
    expect(JSON.stringify(result)).not.toMatch(/sap\.example|password|secret|Authorization|Basic\s/i);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("supports the standard BAPI response element and purchase order output field", () => {
    const client = new SapRfcClient({ endpoint: "https://sap.example/sap/bc/soap/rfc", client: "300" });
    const result = client.parseResponse("BAPI_PO_CREATE1", `<?xml version="1.0"?>
      <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
        <SOAP-ENV:Body>
          <BAPI_PO_CREATE1Response xmlns="urn:sap-com:document:sap:rfc:functions">
            <EXPPURCHASEORDER>4500009876</EXPPURCHASEORDER>
            <RETURN><item><TYPE>S</TYPE><MESSAGE>Purchase order created</MESSAGE></item></RETURN>
          </BAPI_PO_CREATE1Response>
        </SOAP-ENV:Body>
      </SOAP-ENV:Envelope>`);

    expect(result).toMatchObject({
      success: true,
      businessObjectType: "PO",
      documentNumber: "4500009876"
    });
  });

  it("fails closed when a business response element is missing", () => {
    const client = new SapRfcClient({ endpoint: "https://sap.example/sap/bc/soap/rfc", client: "300" });
    const result = client.parseResponse("BAPI_PO_CREATE1", "<html><body>Gateway response</body></html>");

    expect(result).toMatchObject({
      success: false,
      businessObjectType: "PO",
      messages: [
        expect.objectContaining({
          type: "E",
          id: "SOAP",
          number: "502"
        })
      ]
    });
  });
});
