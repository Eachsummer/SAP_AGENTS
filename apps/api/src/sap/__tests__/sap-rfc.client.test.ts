import { describe, expect, it } from "vitest";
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
});
