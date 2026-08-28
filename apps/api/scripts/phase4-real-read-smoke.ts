import { writeFile } from "node:fs/promises";

type SapReadPreflight = {
  ready: boolean;
  executionMode: "mock" | "real-ready" | "real-missing-executor";
  systemKey: string;
  displayName: string;
  client: string;
  credentialEnvKeys: {
    usernameKey: string;
    passwordKey: string;
  };
  checks: { key: string; passed: boolean; message: string }[];
  nextAction: string;
};

type SapHealthSummary = {
  systemKey: string;
  displayName: string;
  client: string;
  status: "mock" | "healthy" | "degraded" | "unhealthy";
  executionMode: string;
  executorReady: boolean;
  pingExecuted: boolean;
  checks: { key: string; passed: boolean; message: string }[];
  nextAction: string;
};

type SapSmokeOption = {
  agentKey: "procure-flow";
  toolName: string;
  label: string;
  validationOrder: number;
  sapIntent: "read" | "write";
  commitRequired: boolean;
  realModeAllowed: boolean;
  input: Record<string, unknown>;
};

type SapSmokeEvidence = {
  evidenceId: string;
  toolName: string;
  actor: string;
  result: {
    success: boolean;
    businessObjectType: string;
    documentNumber?: string;
    messages: { type: string; message: string }[];
  };
  execution: {
    mode: string;
    sapSystemKey: string;
    sapClient: string;
    executorReady: boolean;
    sapIntent: string;
    commitRequired: boolean;
    realModeAllowed: boolean;
  };
  durationMs: number;
  createdAt: string;
};

type RealReadSmokeReport = {
  generatedAt: string;
  apiBaseUrl: string;
  sapTarget: {
    systemKey: string;
    displayName: string;
    client: string;
  };
  health: {
    status: string;
    executionMode: string;
    executorReady: boolean;
    pingExecuted: boolean;
  };
  tools: {
    toolName: string;
    evidenceId: string;
    success: boolean;
    documentNumber?: string;
    message?: string;
    durationMs: number;
  }[];
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const outputFile = process.env.PHASE4_REAL_READ_SMOKE_FILE;
const requestedToolNames = parseToolNames(process.env.PHASE4_REAL_READ_SMOKE_TOOLS);

async function main() {
  const preflight = await getJson<SapReadPreflight>("/platform-config/sap-read-preflight");
  assertRealReady(preflight);

  const health = await getJson<SapHealthSummary>("/sap-health");
  assertHealthy(health);

  const options = (await getJson<SapSmokeOption[]>("/sap-tool-smoke/options"))
    .filter((option) => option.realModeAllowed && option.sapIntent === "read" && !option.commitRequired)
    .filter((option) => requestedToolNames.length === 0 || requestedToolNames.includes(option.toolName))
    .sort((a, b) => a.validationOrder - b.validationOrder);

  if (options.length === 0) {
    throw new Error("No approved real read/simulation smoke options are available for the requested filter.");
  }

  const evidence: SapSmokeEvidence[] = [];
  for (const option of options) {
    evidence.push(
      await postJson<SapSmokeEvidence>("/sap-tool-smoke", {
        agentKey: option.agentKey,
        toolName: option.toolName,
        input: option.input
      })
    );
  }

  const report: RealReadSmokeReport = {
    generatedAt: new Date().toISOString(),
    apiBaseUrl,
    sapTarget: {
      systemKey: preflight.systemKey,
      displayName: preflight.displayName,
      client: preflight.client
    },
    health: {
      status: health.status,
      executionMode: health.executionMode,
      executorReady: health.executorReady,
      pingExecuted: health.pingExecuted
    },
    tools: evidence.map((item) => ({
      toolName: item.toolName,
      evidenceId: item.evidenceId,
      success: item.result.success,
      documentNumber: item.result.documentNumber,
      message: item.result.messages[0]?.message,
      durationMs: item.durationMs
    }))
  };

  assertSafeText(JSON.stringify(report));
  console.log(JSON.stringify(report, null, 2));
  if (outputFile) {
    await writeFile(outputFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Wrote real read smoke report to ${outputFile}.`);
  }

  if (report.tools.some((tool) => !tool.success)) {
    process.exitCode = 1;
  }
}

function assertRealReady(preflight: SapReadPreflight) {
  if (!preflight.ready || preflight.executionMode !== "real-ready") {
    console.error(
      JSON.stringify(
        {
          error: "SAP read preflight is not real-ready.",
          executionMode: preflight.executionMode,
          failedChecks: preflight.checks.filter((check) => !check.passed).map((check) => check.key),
          credentialEnvKeys: preflight.credentialEnvKeys,
          nextAction: preflight.nextAction
        },
        null,
        2
      )
    );
    process.exit(1);
  }
}

function assertHealthy(health: SapHealthSummary) {
  if (health.status !== "healthy" || !health.executorReady || !health.pingExecuted) {
    console.error(
      JSON.stringify(
        {
          error: "SAP health check is not healthy.",
          status: health.status,
          executionMode: health.executionMode,
          executorReady: health.executorReady,
          pingExecuted: health.pingExecuted,
          failedChecks: health.checks.filter((check) => !check.passed).map((check) => check.key),
          nextAction: health.nextAction
        },
        null,
        2
      )
    );
    process.exit(1);
  }
}

async function getJson<T>(route: string): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${route}`, {
    headers: adminHeaders()
  });
  if (!response.ok) {
    throw new Error(`${route} failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as T;
}

async function postJson<T>(route: string, body: unknown): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${route}`, {
    method: "POST",
    headers: {
      ...adminHeaders(),
      "content-type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error(`${route} failed: ${response.status} ${await response.text()}`);
  }
  return (await response.json()) as T;
}

function adminHeaders() {
  return {
    "x-sap-agent-role": "admin",
    "x-sap-agent-account": account
  };
}

function parseToolNames(value: string | undefined) {
  return value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

function assertSafeText(value: string) {
  if (
    /BAPI_|RFC_|\/sap\/bc\/soap\/rfc/i.test(value) ||
    /"(password|apiKey|token|authorization)"\s*:/i.test(value) ||
    /Bearer\s+[A-Za-z0-9._-]+/i.test(value) ||
    /<\?xml|<soap|<\/soap|Authorization:/i.test(value)
  ) {
    throw new Error("Real read smoke report contains unsafe SAP selector or secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
