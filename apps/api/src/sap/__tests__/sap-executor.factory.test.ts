import { describe, expect, it, vi } from "vitest";
import type { SapSystemConfigSummary } from "@sap-agents/shared";
import { createSapExecutorFromSystem, getSapCredentialEnvKeys } from "../sap-executor.factory.js";

const sapSystem: SapSystemConfigSummary = {
  systemKey: "s4-dev-300",
  displayName: "S/4HANA DEV 300",
  environment: "development",
  client: "300",
  baseUrl: "https://sap-dev.corp.internal",
  soapRfcPath: "/sap/bc/soap/rfc",
  useMockTools: false,
  writeEnabled: true,
  paymentExecutionEnabled: false,
  credentialRef: "secret:sap-s4-dev-300",
  lastHealthCheckStatus: "healthy"
};

describe("SAP executor factory", () => {
  it("derives non-secret credential env var names from a credential reference", () => {
    expect(getSapCredentialEnvKeys("secret:sap-s4-dev-300")).toEqual({
      usernameKey: "SAP_CREDENTIAL_SAP_S4_DEV_300_USERNAME",
      passwordKey: "SAP_CREDENTIAL_SAP_S4_DEV_300_PASSWORD"
    });
  });

  it("does not create an executor while mock tools are enabled", () => {
    const executor = createSapExecutorFromSystem({ ...sapSystem, useMockTools: true });

    expect(executor).toBeUndefined();
  });

  it("does not create an executor without a resolvable credential reference", () => {
    const executor = createSapExecutorFromSystem(sapSystem, {
      resolveCredential: () => undefined
    });

    expect(executor).toBeUndefined();
  });

  it("does not create an executor from placeholder endpoint or mock credential references", () => {
    const resolveCredential = vi.fn().mockReturnValue({ username: "SAP_AGENT", password: "top-secret" });

    expect(
      createSapExecutorFromSystem(
        { ...sapSystem, baseUrl: "https://sap-dev-300.example.internal" },
        { resolveCredential }
      )
    ).toBeUndefined();
    expect(
      createSapExecutorFromSystem(
        { ...sapSystem, credentialRef: "mock-secret:sap-s4-dev-300" },
        { resolveCredential }
      )
    ).toBeUndefined();
    expect(resolveCredential).not.toHaveBeenCalled();
  });

  it("creates an executor that calls the SAP RFC client with endpoint, client, credential, and commit", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(`<?xml version="1.0"?>
          <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
            <SOAP-ENV:Body>
              <BAPI_PO_CREATE1.Response xmlns="urn:sap-com:document:sap:rfc:functions">
                <PURCHASEORDER>4500009999</PURCHASEORDER>
                <RETURN><TYPE>S</TYPE><MESSAGE>PO created</MESSAGE></RETURN>
              </BAPI_PO_CREATE1.Response>
            </SOAP-ENV:Body>
          </SOAP-ENV:Envelope>`)
      )
      .mockResolvedValueOnce(new Response("<ok />"));
    const executor = createSapExecutorFromSystem(sapSystem, {
      fetchImpl,
      resolveCredential: () => ({ username: "SAP_AGENT", password: "top-secret" })
    });

    const result = await executor?.call({ functionName: "BAPI_PO_CREATE1", payload: {}, commit: true });

    expect(result?.documentNumber).toBe("4500009999");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://sap-dev.corp.internal/sap/bc/soap/rfc?sap-client=300");
    expect(fetchImpl.mock.calls[0]?.[1]?.headers).toMatchObject({
      authorization: expect.stringMatching(/^Basic /)
    });
    expect(JSON.stringify(result)).not.toContain("top-secret");
  });
});
