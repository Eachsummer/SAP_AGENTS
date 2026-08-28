import "reflect-metadata";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformConfigService } from "../../platform/config/platform-config.service.js";
import { SapHealthService } from "../sap-health.service.js";

const envKeysToClean = ["SAP_CREDENTIAL_SAP_S4_DEV_302_USERNAME", "SAP_CREDENTIAL_SAP_S4_DEV_302_PASSWORD"];

describe("SAP health service", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of envKeysToClean) {
      delete process.env[key];
    }
    const config = new PlatformConfigService();
    config.updateSapSystem("s4-dev-300", {
      baseUrl: "https://sap-dev-300.example.internal",
      client: "300",
      credentialRef: "mock-secret:sap-s4-dev-300",
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false
    });
    config.activateSapSystem("s4-dev-300");
  });

  it("reports mock mode without executing SAP or leaking credentials", async () => {
    const config = new PlatformConfigService();
    const health = await new SapHealthService(config).check();

    expect(health).toMatchObject({
      status: "mock",
      executionMode: "mock",
      pingExecuted: false,
      systemKey: "s4-dev-300",
      client: "300"
    });
    expect(health.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "endpointConfigured", passed: false }),
        expect.objectContaining({ key: "credentialReferenceConfigured", passed: false })
      ])
    );
    expect(JSON.stringify(health)).not.toMatch(/password|apiKey|token|Authorization|BAPI_|RFC_/i);
  });

  it("runs one fixed safe ping when DEV SAP real mode is fully configured", async () => {
    const config = new PlatformConfigService();
    config.updateSapSystem("s4-dev-300", {
      baseUrl: "https://sap-dev.corp.internal",
      client: "302",
      credentialRef: "secret:sap-s4-dev-302",
      useMockTools: false,
      writeEnabled: false,
      paymentExecutionEnabled: false
    });
    config.activateSapSystem("s4-dev-300");
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_302_USERNAME = "SAP_AGENT";
    process.env.SAP_CREDENTIAL_SAP_S4_DEV_302_PASSWORD = "top-secret";

    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(`<?xml version="1.0"?>
        <SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/">
          <SOAP-ENV:Body>
            <RFC_PING.Response xmlns="urn:sap-com:document:sap:rfc:functions" />
          </SOAP-ENV:Body>
        </SOAP-ENV:Envelope>`)
    );
    vi.stubGlobal("fetch", fetchImpl);

    const health = await new SapHealthService(config).check();

    expect(health).toMatchObject({
      status: "healthy",
      executionMode: "real-ready",
      pingExecuted: true,
      systemKey: "s4-dev-300",
      endpoint: "https://sap-dev.corp.internal/sap/bc/soap/rfc",
      client: "302",
      safeOperation: "soap-rfc-ping"
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String(fetchImpl.mock.calls[0]?.[0])).toBe("https://sap-dev.corp.internal/sap/bc/soap/rfc?sap-client=302");
    expect(JSON.stringify(health)).not.toMatch(/top-secret|SAP_AGENT|password|Authorization|BAPI_|RFC_/i);
  });

  it("reports blocked readiness when real mode is enabled without credentials", async () => {
    const config = new PlatformConfigService();
    config.updateSapSystem("s4-dev-300", {
      baseUrl: "https://sap-dev.corp.internal",
      client: "302",
      credentialRef: "secret:sap-s4-dev-302",
      useMockTools: false,
      writeEnabled: false,
      paymentExecutionEnabled: false
    });
    config.activateSapSystem("s4-dev-300");

    const health = await new SapHealthService(config).check();

    expect(health).toMatchObject({
      status: "blocked",
      executionMode: "real-missing-executor",
      pingExecuted: false,
      nextAction: expect.stringContaining("credential")
    });
    expect(JSON.stringify(health)).not.toMatch(/password|Authorization|BAPI_|RFC_/i);
  });
});
