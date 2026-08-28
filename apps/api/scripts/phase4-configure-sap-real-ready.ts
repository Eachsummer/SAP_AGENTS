type PlatformConfigSummary = {
  sapSystem: SapSystemConfigSummary;
  sapSystems?: SapSystemConfigSummary[];
};

type SapSystemConfigSummary = {
  systemKey: string;
  displayName: string;
  environment: string;
  client: string;
  baseUrl?: string;
  soapRfcPath: string;
  credentialRef: string;
  useMockTools: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
};

type SapReadPreflight = {
  ready: boolean;
  executionMode: "mock" | "real-ready" | "real-missing-executor";
  systemKey: string;
  displayName: string;
  client: string;
  credentialRef: string;
  credentialEnvKeys: {
    usernameKey: string;
    passwordKey: string;
  };
  checks: {
    key: string;
    passed: boolean;
    message: string;
  }[];
  nextAction: string;
};

type HandoffReport = {
  handoffStatus: "ready-for-review" | "not-ready";
  signOffGates: {
    key: string;
    passed: boolean;
    detail: string;
  }[];
  readiness: {
    completedTools: number;
    totalTools: number;
    blockers: string[];
  };
  evidenceStore: {
    driver: string;
    persistent: boolean;
  };
  nextAction: string;
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const systemKey = process.env.PHASE4_SAP_SYSTEM_KEY ?? "s4-dev-300";
const resetMock = process.env.PHASE4_RESET_MOCK === "true";

async function main() {
  const before = await getJson<PlatformConfigSummary>("/platform-config");
  const current = before.sapSystems?.find((system) => system.systemKey === systemKey) ?? before.sapSystem;
  if (!current || current.systemKey !== systemKey) {
    throw new Error(`Unknown SAP systemKey ${systemKey}.`);
  }

  if (resetMock) {
    const summary = await patchSapSystem(systemKey, {
      useMockTools: true,
      writeEnabled: false,
      paymentExecutionEnabled: false
    });
    await postJson(`/platform-config/sap-systems/${encodeURIComponent(systemKey)}/activate`, {});
    printReset(summary.sapSystem);
    return;
  }

  const baseUrl = process.env.PHASE4_SAP_BASE_URL ?? current.baseUrl;
  if (!baseUrl) {
    throw new Error("PHASE4_SAP_BASE_URL is required when the selected SAP system has no baseUrl.");
  }

  const credentialRef = process.env.PHASE4_SAP_CREDENTIAL_REF ?? current.credentialRef;
  const client = process.env.PHASE4_SAP_CLIENT ?? current.client;
  const writeEnabled = process.env.PHASE4_SAP_WRITE_ENABLED === undefined ? true : process.env.PHASE4_SAP_WRITE_ENABLED === "true";

  await patchSapSystem(systemKey, {
    baseUrl,
    client,
    credentialRef,
    useMockTools: false,
    writeEnabled,
    paymentExecutionEnabled: false
  });
  await postJson(`/platform-config/sap-systems/${encodeURIComponent(systemKey)}/activate`, {});

  const preflight = await getJson<SapReadPreflight>("/platform-config/sap-read-preflight");
  const handoff = await getJson<HandoffReport>("/sap-phase4-handoff-report");
  assertSafeText(JSON.stringify({ preflight, handoff }));
  printResult(preflight, handoff);

  if (preflight.executionMode !== "real-ready") {
    process.exitCode = 1;
  }
}

async function patchSapSystem(systemKey: string, body: Partial<SapSystemConfigSummary>) {
  return patchJson<PlatformConfigSummary>(`/platform-config/sap-systems/${encodeURIComponent(systemKey)}`, body);
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: adminHeaders()
  });
  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as T;
}

async function postJson<T>(path: string, body: T) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: "POST",
    headers: {
      ...adminHeaders(),
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

async function patchJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: "PATCH",
    headers: {
      ...adminHeaders(),
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as T;
}

function adminHeaders() {
  return {
    "x-sap-agent-role": "admin",
    "x-sap-agent-account": account
  };
}

function assertSafeText(value: string) {
  if (/"(password|apiKey|token|authorization)"\s*:/i.test(value) || /Bearer\s+[A-Za-z0-9._-]+/i.test(value)) {
    throw new Error("Configuration output contains secret-like content.");
  }
}

function printReset(system: SapSystemConfigSummary) {
  console.log(
    JSON.stringify(
      {
        systemKey: system.systemKey,
        client: system.client,
        mode: "mock",
        writeEnabled: system.writeEnabled,
        paymentExecutionEnabled: system.paymentExecutionEnabled,
        nextAction: "SAP mock mode restored for the selected system."
      },
      null,
      2
    )
  );
}

function printResult(preflight: SapReadPreflight, handoff: HandoffReport) {
  console.log(
    JSON.stringify(
      {
        systemKey: preflight.systemKey,
        displayName: preflight.displayName,
        client: preflight.client,
        executionMode: preflight.executionMode,
        readPreflightReady: preflight.ready,
        credentialEnvKeys: preflight.credentialEnvKeys,
        checks: preflight.checks.map((check) => ({
          key: check.key,
          passed: check.passed,
          message: check.message
        })),
        handoffStatus: handoff.handoffStatus,
        evidenceStore: handoff.evidenceStore,
        completedTools: `${handoff.readiness.completedTools}/${handoff.readiness.totalTools}`,
        signOffGates: handoff.signOffGates.map((gate) => ({
          key: gate.key,
          passed: gate.passed,
          detail: gate.detail
        })),
        nextAction: preflight.ready ? handoff.nextAction : preflight.nextAction
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
