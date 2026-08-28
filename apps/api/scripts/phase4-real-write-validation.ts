import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";

type SapWritePreflight = {
  systemKey: string;
  displayName: string;
  environment: string;
  client: string;
  executionMode: string;
  executorReady: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  writeValidationReady: boolean;
  tools: {
    toolName: string;
    stage: string;
    riskLevel: string;
    commitRequired: boolean;
    requiresHumanConfirmation: boolean;
    directPaymentExecutionAllowed: boolean;
    readyForRealWrite: boolean;
    blockers: string[];
  }[];
};

type SapWriteEvidence = {
  evidenceId: string;
  toolName: string;
  actor: string;
  inputSummary: {
    fields: Record<string, unknown>;
    redactedFieldCount: number;
  };
  result: {
    success: boolean;
    businessObjectType: string;
    documentNumber?: string;
    documentYear?: string;
    messages: { type: string; message: string }[];
  };
  execution: {
    mode: string;
    sapSystemKey: string;
    sapClient: string;
    executorReady: boolean;
    sapIntent: "write";
    commitRequired: boolean;
    realModeAllowed: boolean;
  };
  durationMs: number;
  createdAt: string;
};

type RealWriteValidationReport = {
  generatedAt: string;
  apiBaseUrl: string;
  sapTarget: {
    systemKey: string;
    displayName: string;
    environment: string;
    client: string;
  };
  tool: {
    toolName: string;
    stage: string;
    riskLevel: string;
    commitRequired: boolean;
    requiresHumanConfirmation: boolean;
  };
  evidence: {
    evidenceId: string;
    success: boolean;
    businessObjectType: string;
    documentNumber?: string;
    documentYear?: string;
    messages: { type: string; message: string }[];
    durationMs: number;
  };
};

const requiredAcknowledgement = "DEV_SANDBOX_WRITE_VALIDATION";
const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const toolName = process.env.PHASE4_WRITE_TOOL;
const inputFile = process.env.PHASE4_WRITE_INPUT_FILE;
const acknowledgement = process.env.PHASE4_WRITE_ACK;
const comment = process.env.PHASE4_WRITE_COMMENT ?? "Phase 4 controlled DEV/Sandbox write validation.";
const outputFile = process.env.PHASE4_WRITE_VALIDATION_FILE;
const repoRoot = process.env.INIT_CWD || resolve(process.cwd(), "../..");

async function main() {
  if (!toolName) {
    throw new Error("PHASE4_WRITE_TOOL is required.");
  }
  if (!inputFile) {
    throw new Error("PHASE4_WRITE_INPUT_FILE is required.");
  }
  if (acknowledgement !== requiredAcknowledgement) {
    throw new Error(`PHASE4_WRITE_ACK must equal ${requiredAcknowledgement}.`);
  }

  const input = await readInput(inputFile);
  const preflight = await getJson<SapWritePreflight>("/sap-write-preflight");
  const selectedTool = preflight.tools.find((tool) => tool.toolName === toolName);
  if (!selectedTool) {
    throw new Error(`Unknown or non-write Business Tool for write validation: ${toolName}.`);
  }
  if (!selectedTool.readyForRealWrite) {
    console.error(
      JSON.stringify(
        {
          error: "Selected Business Tool is not ready for real DEV/Sandbox write validation.",
          toolName,
          executionMode: preflight.executionMode,
          executorReady: preflight.executorReady,
          writeEnabled: preflight.writeEnabled,
          paymentExecutionEnabled: preflight.paymentExecutionEnabled,
          blockers: selectedTool.blockers
        },
        null,
        2
      )
    );
    process.exit(1);
  }
  if (selectedTool.directPaymentExecutionAllowed) {
    throw new Error("Direct payment execution is not allowed in Phase 4.");
  }

  const evidence = await postJson<SapWriteEvidence>("/sap-write-validation", {
    agentKey: "procure-flow",
    toolName,
    input,
    acknowledgement,
    comment
  });

  const report: RealWriteValidationReport = {
    generatedAt: new Date().toISOString(),
    apiBaseUrl,
    sapTarget: {
      systemKey: preflight.systemKey,
      displayName: preflight.displayName,
      environment: preflight.environment,
      client: preflight.client
    },
    tool: {
      toolName: selectedTool.toolName,
      stage: selectedTool.stage,
      riskLevel: selectedTool.riskLevel,
      commitRequired: selectedTool.commitRequired,
      requiresHumanConfirmation: selectedTool.requiresHumanConfirmation
    },
    evidence: {
      evidenceId: evidence.evidenceId,
      success: evidence.result.success,
      businessObjectType: evidence.result.businessObjectType,
      documentNumber: evidence.result.documentNumber,
      documentYear: evidence.result.documentYear,
      messages: evidence.result.messages,
      durationMs: evidence.durationMs
    }
  };

  assertSafeText(JSON.stringify(report));
  console.log(JSON.stringify(report, null, 2));
  if (outputFile) {
    await writeFile(resolveRepoPath(outputFile), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Wrote real write validation report to ${outputFile}.`);
  }

  if (!report.evidence.success) {
    process.exitCode = 1;
  }
}

async function readInput(filePath: string) {
  const parsed = JSON.parse(await readFile(resolveRepoPath(filePath), "utf8")) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("PHASE4_WRITE_INPUT_FILE must contain a JSON object.");
  }
  const record = parsed as Record<string, unknown>;
  const input =
    record.input && typeof record.input === "object" && !Array.isArray(record.input)
      ? (record.input as Record<string, unknown>)
      : record;
  assertSafeText(JSON.stringify(input));
  return input;
}

function resolveRepoPath(filePath: string) {
  return isAbsolute(filePath) ? filePath : resolve(repoRoot, filePath);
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

function assertSafeText(value: string) {
  if (
    /BAPI_|RFC_|\/sap\/bc\/soap\/rfc/i.test(value) ||
    /"(password|apiKey|token|authorization)"\s*:/i.test(value) ||
    /Bearer\s+[A-Za-z0-9._-]+/i.test(value) ||
    /<\?xml|<soap|<\/soap|Authorization:/i.test(value)
  ) {
    throw new Error("Real write validation input or report contains unsafe SAP selector or secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
