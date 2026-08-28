import { writeFile } from "node:fs/promises";

type PlatformConfigSummary = {
  sapSystem: {
    systemKey: string;
    displayName: string;
    environment: string;
    client: string;
    useMockTools: boolean;
    writeEnabled: boolean;
    paymentExecutionEnabled: boolean;
    credentialRef: string;
  };
  llmProvider: {
    llmProviderKey: string;
    modelName: string;
    apiKeyRef: string;
  };
};

type SapHealthSummary = {
  systemKey: string;
  displayName: string;
  client: string;
  mockMode: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  executorReady: boolean;
  status: "mock" | "healthy" | "degraded" | "unhealthy";
  executionMode: string;
  checks: { key: string; passed: boolean; message: string }[];
  nextAction: string;
};

type SapReadPreflight = {
  ready: boolean;
  executionMode: "mock" | "real-ready" | "real-missing-executor";
  systemKey: string;
  client: string;
  credentialEnvKeys: {
    usernameKey: string;
    passwordKey: string;
  };
  checks: { key: string; passed: boolean; message: string }[];
  nextAction: string;
};

type SapToolIoOption = {
  agentKey: "procure-flow";
  toolName: string;
  label: string;
  riskLevel: string;
  stage: string;
  intent: "read" | "write";
  commitRequired: boolean;
  requiresHumanConfirmation: boolean;
  sampleInput: Record<string, unknown>;
};

type SapToolIoResult = {
  toolName: string;
  label: string;
  check: {
    ready: boolean;
    missingFields: string[];
    requiresConfirmation: boolean;
  };
  executed: boolean;
  result: {
    success: boolean;
    businessObjectType: string;
    documentNumber?: string;
    messages: { type: string; message: string }[];
  } | null;
  execution: {
    mode: string;
    sapSystemKey: string;
    sapClient: string;
    sapIntent: "read" | "write";
    commitRequired: boolean;
    requiresHumanConfirmation: boolean;
    realSapCalled: boolean;
  };
  durationMs: number;
};

type SapSmokeOption = {
  toolName: string;
  label: string;
  validationOrder: number;
  riskLevel: string;
  stage: string;
  sapIntent: "read" | "write";
  commitRequired: boolean;
  realModeAllowed: boolean;
};

type SapWritePreflight = {
  executionMode: string;
  executorReady: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  writeValidationReady: boolean;
  tools: {
    toolName: string;
    readyForRealWrite: boolean;
    blockers: string[];
  }[];
};

type Phase4Readiness = {
  completed: boolean;
  tools: {
    toolName: string;
    done: boolean;
  }[];
  blockers: string[];
};

type HandoffReport = {
  handoffStatus: "ready-for-review" | "not-ready";
  evidenceStore: {
    driver: string;
    persistent: boolean;
    warning?: string;
  };
  readiness: Phase4Readiness;
  signOffGates: {
    key: string;
    passed: boolean;
    detail: string;
  }[];
  tools: {
    toolName: string;
    done: boolean;
    latestEvidenceId?: string;
  }[];
  nextAction: string;
};

type AuditReport = {
  generatedAt: string;
  apiBaseUrl: string;
  strict: boolean;
  activeConfig: {
    sapSystemKey: string;
    sapDisplayName: string;
    sapClient: string;
    sapEnvironment: string;
    mockMode: boolean;
    writeEnabled: boolean;
    paymentExecutionEnabled: boolean;
    sapCredentialRef: string;
    llmProviderKey: string;
    llmModelName: string;
    llmApiKeyRef: string;
  };
  health: {
    status: string;
    executionMode: string;
    executorReady: boolean;
    failedChecks: string[];
    nextAction: string;
  };
  readPreflight: {
    ready: boolean;
    executionMode: string;
    credentialEnvKeys: {
      usernameKey: string;
      passwordKey: string;
    };
    failedChecks: string[];
    nextAction: string;
  };
  toolIo: {
    total: number;
    passed: number;
    failed: { toolName: string; reason: string }[];
    tools: {
      toolName: string;
      label: string;
      stage: string;
      riskLevel: string;
      intent: "read" | "write";
      commitRequired: boolean;
      requiresHumanConfirmation: boolean;
      checkReady: boolean;
      executed: boolean;
      success: boolean;
      documentNumber?: string;
      durationMs: number;
    }[];
  };
  smokeOptions: {
    total: number;
    orderedTools: string[];
  };
  writePreflight: {
    executionMode: string;
    executorReady: boolean;
    writeEnabled: boolean;
    paymentExecutionEnabled: boolean;
    readyTools: string[];
    blockedTools: { toolName: string; blockers: string[] }[];
  };
  handoff: {
    status: string;
    evidenceStore: HandoffReport["evidenceStore"];
    completedTools: string;
    gates: {
      key: string;
      passed: boolean;
      detail: string;
    }[];
    remainingTools: string[];
    blockers: string[];
    nextAction: string;
  };
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const strict = process.env.PHASE4_AUDIT_STRICT === "true";
const jsonFile = process.env.PHASE4_AUDIT_JSON_FILE;
const markdownFile = process.env.PHASE4_AUDIT_MARKDOWN_FILE;

async function main() {
  const [config, health, readPreflight, toolOptions, smokeOptions, writePreflight, readiness, handoff] = await Promise.all([
    getJson<PlatformConfigSummary>("/platform-config"),
    getJson<SapHealthSummary>("/sap-health"),
    getJson<SapReadPreflight>("/platform-config/sap-read-preflight"),
    getJson<SapToolIoOption[]>("/sap-tool-io-test/options"),
    getJson<SapSmokeOption[]>("/sap-tool-smoke/options"),
    getJson<SapWritePreflight>("/sap-write-preflight"),
    getJson<Phase4Readiness>("/sap-phase4-readiness"),
    getJson<HandoffReport>("/sap-phase4-handoff-report")
  ]);

  const toolIoResults = await runToolIoTests(toolOptions);
  const report = buildAuditReport({
    config,
    health,
    readPreflight,
    toolOptions,
    toolIoResults,
    smokeOptions,
    writePreflight,
    readiness,
    handoff
  });

  assertSafeText(JSON.stringify(report));
  printAudit(report);

  if (jsonFile) {
    await writeFile(jsonFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Wrote sanitized Phase 4 audit JSON to ${jsonFile}.`);
  }

  if (markdownFile) {
    const markdown = renderMarkdown(report);
    assertSafeText(markdown);
    await writeFile(markdownFile, markdown, "utf8");
    console.log(`Wrote sanitized Phase 4 audit Markdown to ${markdownFile}.`);
  }

  if (strict && report.handoff.status !== "ready-for-review") {
    console.error("Phase 4 strict audit failed because handoff is not ready-for-review.");
    process.exitCode = 1;
  }
}

async function runToolIoTests(options: SapToolIoOption[]) {
  const results: SapToolIoResult[] = [];
  for (const option of options) {
    const result = await postJson<SapToolIoResult>("/sap-tool-io-test", {
      agentKey: option.agentKey,
      toolName: option.toolName,
      input: option.sampleInput,
      actor: account
    });
    results.push(result);
  }
  return results;
}

function buildAuditReport(input: {
  config: PlatformConfigSummary;
  health: SapHealthSummary;
  readPreflight: SapReadPreflight;
  toolOptions: SapToolIoOption[];
  toolIoResults: SapToolIoResult[];
  smokeOptions: SapSmokeOption[];
  writePreflight: SapWritePreflight;
  readiness: Phase4Readiness;
  handoff: HandoffReport;
}): AuditReport {
  const toolByName = new Map(input.toolOptions.map((option) => [option.toolName, option]));
  const toolRows = input.toolIoResults.map((result) => {
    const option = toolByName.get(result.toolName);
    return {
      toolName: result.toolName,
      label: result.label,
      stage: option?.stage ?? "",
      riskLevel: option?.riskLevel ?? "",
      intent: result.execution.sapIntent,
      commitRequired: result.execution.commitRequired,
      requiresHumanConfirmation: result.execution.requiresHumanConfirmation,
      checkReady: result.check.ready,
      executed: result.executed,
      success: Boolean(result.result?.success),
      documentNumber: result.result?.documentNumber,
      durationMs: result.durationMs
    };
  });
  const failedToolIo = toolRows
    .filter((tool) => !tool.checkReady || !tool.executed || !tool.success)
    .map((tool) => ({
      toolName: tool.toolName,
      reason: !tool.checkReady ? "input check not ready" : !tool.executed ? "not executed" : "mock IO result failed"
    }));

  return {
    generatedAt: new Date().toISOString(),
    apiBaseUrl,
    strict,
    activeConfig: {
      sapSystemKey: input.config.sapSystem.systemKey,
      sapDisplayName: input.config.sapSystem.displayName,
      sapClient: input.config.sapSystem.client,
      sapEnvironment: input.config.sapSystem.environment,
      mockMode: input.config.sapSystem.useMockTools,
      writeEnabled: input.config.sapSystem.writeEnabled,
      paymentExecutionEnabled: input.config.sapSystem.paymentExecutionEnabled,
      sapCredentialRef: input.config.sapSystem.credentialRef,
      llmProviderKey: input.config.llmProvider.llmProviderKey,
      llmModelName: input.config.llmProvider.modelName,
      llmApiKeyRef: input.config.llmProvider.apiKeyRef
    },
    health: {
      status: input.health.status,
      executionMode: input.health.executionMode,
      executorReady: input.health.executorReady,
      failedChecks: input.health.checks.filter((check) => !check.passed).map((check) => check.key),
      nextAction: input.health.nextAction
    },
    readPreflight: {
      ready: input.readPreflight.ready,
      executionMode: input.readPreflight.executionMode,
      credentialEnvKeys: input.readPreflight.credentialEnvKeys,
      failedChecks: input.readPreflight.checks.filter((check) => !check.passed).map((check) => check.key),
      nextAction: input.readPreflight.nextAction
    },
    toolIo: {
      total: toolRows.length,
      passed: toolRows.length - failedToolIo.length,
      failed: failedToolIo,
      tools: toolRows
    },
    smokeOptions: {
      total: input.smokeOptions.length,
      orderedTools: [...input.smokeOptions].sort((a, b) => a.validationOrder - b.validationOrder).map((option) => option.toolName)
    },
    writePreflight: {
      executionMode: input.writePreflight.executionMode,
      executorReady: input.writePreflight.executorReady,
      writeEnabled: input.writePreflight.writeEnabled,
      paymentExecutionEnabled: input.writePreflight.paymentExecutionEnabled,
      readyTools: input.writePreflight.tools.filter((tool) => tool.readyForRealWrite).map((tool) => tool.toolName),
      blockedTools: input.writePreflight.tools
        .filter((tool) => !tool.readyForRealWrite)
        .map((tool) => ({ toolName: tool.toolName, blockers: tool.blockers }))
    },
    handoff: {
      status: input.handoff.handoffStatus,
      evidenceStore: input.handoff.evidenceStore,
      completedTools: `${input.readiness.tools.filter((tool) => tool.done).length}/${input.readiness.tools.length}`,
      gates: input.handoff.signOffGates,
      remainingTools: input.handoff.tools.filter((tool) => !tool.done).map((tool) => tool.toolName),
      blockers: input.readiness.blockers,
      nextAction: input.handoff.nextAction
    }
  };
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

async function postJson<T>(path: string, body: unknown): Promise<T> {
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
  return (await response.json()) as T;
}

function adminHeaders() {
  return {
    "x-sap-agent-role": "admin",
    "x-sap-agent-account": account
  };
}

function printAudit(report: AuditReport) {
  console.log(
    JSON.stringify(
      {
        phase: "Phase 4 SAP DEV/Sandbox Integration",
        generatedAt: report.generatedAt,
        activeSap: {
          systemKey: report.activeConfig.sapSystemKey,
          client: report.activeConfig.sapClient,
          environment: report.activeConfig.sapEnvironment,
          mockMode: report.activeConfig.mockMode,
          writeEnabled: report.activeConfig.writeEnabled,
          paymentExecutionEnabled: report.activeConfig.paymentExecutionEnabled
        },
        activeLlm: {
          providerKey: report.activeConfig.llmProviderKey,
          modelName: report.activeConfig.llmModelName
        },
        health: report.health,
        readPreflight: report.readPreflight,
        toolIo: {
          passed: `${report.toolIo.passed}/${report.toolIo.total}`,
          failed: report.toolIo.failed
        },
        smokeOptions: report.smokeOptions,
        writePreflight: {
          executionMode: report.writePreflight.executionMode,
          executorReady: report.writePreflight.executorReady,
          writeEnabled: report.writePreflight.writeEnabled,
          readyTools: report.writePreflight.readyTools,
          blockedToolCount: report.writePreflight.blockedTools.length
        },
        handoff: report.handoff
      },
      null,
      2
    )
  );
}

function renderMarkdown(report: AuditReport) {
  const lines = [
    "# Phase 4 Status Audit",
    "",
    `Generated at: ${report.generatedAt}`,
    "",
    "## Active Configuration",
    "",
    `- SAP: ${report.activeConfig.sapDisplayName} / Client ${report.activeConfig.sapClient}`,
    `- Environment: ${report.activeConfig.sapEnvironment}`,
    `- Mock mode: ${report.activeConfig.mockMode ? "yes" : "no"}`,
    `- Write enabled: ${report.activeConfig.writeEnabled ? "yes" : "no"}`,
    `- Payment execution enabled: ${report.activeConfig.paymentExecutionEnabled ? "yes" : "no"}`,
    `- LLM: ${report.activeConfig.llmProviderKey} / ${report.activeConfig.llmModelName}`,
    "",
    "## Tool IO Contract",
    "",
    `Passed: ${report.toolIo.passed}/${report.toolIo.total}`,
    "",
    "| Tool | Stage | Intent | Commit | Confirmation | Result |",
    "| --- | --- | --- | --- | --- | --- |",
    ...report.toolIo.tools.map(
      (tool) =>
        `| ${tool.toolName} | ${tool.stage} | ${tool.intent} | ${tool.commitRequired ? "yes" : "no"} | ${
          tool.requiresHumanConfirmation ? "yes" : "no"
        } | ${tool.success ? "pass" : "fail"} |`
    ),
    "",
    "## Handoff Gates",
    "",
    `Status: ${report.handoff.status}`,
    "",
    "| Gate | Passed | Detail |",
    "| --- | --- | --- |",
    ...report.handoff.gates.map((gate) => `| ${gate.key} | ${gate.passed ? "yes" : "no"} | ${gate.detail} |`),
    "",
    "## Remaining Tools",
    "",
    ...(report.handoff.remainingTools.length > 0 ? report.handoff.remainingTools.map((tool) => `- ${tool}`) : ["- none"]),
    "",
    "## Next Action",
    "",
    report.handoff.nextAction,
    ""
  ];
  return `${lines.join("\n")}\n`;
}

function assertSafeText(value: string) {
  if (
    /"(password|apiKey|token|authorization)"\s*:/i.test(value) ||
    /Bearer\s+[A-Za-z0-9._-]+/i.test(value) ||
    /<\?xml|<soap|<\/soap|Authorization:/i.test(value)
  ) {
    throw new Error("Phase 4 audit output contains secret-like or raw transport content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
