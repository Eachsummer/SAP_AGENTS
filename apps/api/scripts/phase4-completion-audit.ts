import { writeFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import { isEvidenceStoreHandoffReady } from "../src/sap/sap-evidence-store-handoff.js";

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
  status: "mock" | "healthy" | "blocked" | "error";
  executionMode: "mock" | "real-ready" | "real-missing-executor" | "real-error";
  systemKey: string;
  displayName: string;
  client: string;
  mockMode: boolean;
  writeEnabled: boolean;
  paymentExecutionEnabled: boolean;
  executorReady: boolean;
  pingExecuted: boolean;
  safeOperation: "not-executed" | "soap-rfc-ping";
  checks: { key: string; passed: boolean; message: string }[];
  nextAction: string;
};

type SapReadPreflight = {
  ready: boolean;
  executionMode: "mock" | "real-ready" | "real-missing-executor";
  systemKey: string;
  client: string;
  checks: { key: string; passed: boolean; message: string }[];
  nextAction: string;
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

type SapToolIoOption = {
  agentKey: "procure-flow";
  toolName: string;
  label: string;
  stage: string;
  riskLevel: string;
  intent: "read" | "write";
  commitRequired: boolean;
  requiresHumanConfirmation: boolean;
  sampleInput: Record<string, unknown>;
};

type SapToolIoResult = {
  toolName: string;
  check: {
    ready: boolean;
    missingFields: string[];
  };
  executed: boolean;
  result: {
    success: boolean;
    documentNumber?: string;
  } | null;
  execution: {
    realSapCalled: boolean;
  };
};

type Phase4Readiness = {
  completed: boolean;
  evidenceStore: {
    driver: string;
    persistent: boolean;
    warning?: string;
  };
  tools: {
    toolName: string;
    done: boolean;
    latestEvidenceId?: string;
  }[];
  blockers: string[];
  nextAction: string;
};

type EvidenceStoreHealth = {
  status: "ready" | "degraded" | "error";
  driver: string;
  persistent: boolean;
  reachable: boolean;
  schemaReady: boolean;
  evidenceCount: number;
  handoffReady: boolean;
  nextAction: string;
};

type HandoffReport = {
  handoffStatus: "ready-for-review" | "not-ready";
  evidenceStore: Phase4Readiness["evidenceStore"];
  readiness: {
    completed: boolean;
    completedTools: number;
    totalTools: number;
    blockers: string[];
  };
  signOffGates: {
    key: string;
    label: string;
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

type CompletionCriterion = {
  key: string;
  label: string;
  passed: boolean;
  evidence: string;
  requiredForCompletion: boolean;
};

type CompletionAuditReport = {
  generatedAt: string;
  apiBaseUrl: string;
  strict: boolean;
  phase: "Phase 4";
  completionStatus: "complete" | "not-complete";
  activeTarget: {
    systemKey: string;
    displayName: string;
    environment: string;
    client: string;
    mockMode: boolean;
    writeEnabled: boolean;
    paymentExecutionEnabled: boolean;
  };
  criteria: CompletionCriterion[];
  toolIo: {
    passed: number;
    total: number;
    failedTools: string[];
  };
  evidence: {
    storeDriver: string;
    persistent: boolean;
    reachable: boolean;
    schemaReady: boolean;
    completedTools: string;
    missingTools: string[];
  };
  remainingActions: string[];
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const strict = process.env.PHASE4_COMPLETION_AUDIT_STRICT === "true";
const jsonFile = process.env.PHASE4_COMPLETION_AUDIT_JSON_FILE;
const markdownFile = process.env.PHASE4_COMPLETION_AUDIT_MARKDOWN_FILE;
const repoRoot = process.env.INIT_CWD || resolve(process.cwd(), "../..");

async function main() {
  const [config, health, readPreflight, writePreflight, readiness, handoff, evidenceStoreHealth, toolOptions] = await Promise.all([
    getJson<PlatformConfigSummary>("/platform-config"),
    getJson<SapHealthSummary>("/sap-health"),
    getJson<SapReadPreflight>("/platform-config/sap-read-preflight"),
    getJson<SapWritePreflight>("/sap-write-preflight"),
    getJson<Phase4Readiness>("/sap-phase4-readiness"),
    getJson<HandoffReport>("/sap-phase4-handoff-report"),
    getJson<EvidenceStoreHealth>("/sap-evidence-store-health"),
    getJson<SapToolIoOption[]>("/sap-tool-io-test/options")
  ]);

  const toolIoResults = await runToolIo(toolOptions);
  const report = buildReport({
    config,
    health,
    readPreflight,
    writePreflight,
    readiness,
    handoff,
    evidenceStoreHealth,
    toolOptions,
    toolIoResults
  });

  assertSafeText(JSON.stringify(report));
  console.log(JSON.stringify(report, null, 2));

  if (jsonFile) {
    await writeFile(resolveRepoPath(jsonFile), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Wrote Phase 4 completion audit JSON to ${jsonFile}.`);
  }
  if (markdownFile) {
    const markdown = renderMarkdown(report);
    assertSafeText(markdown);
    await writeFile(resolveRepoPath(markdownFile), markdown, "utf8");
    console.log(`Wrote Phase 4 completion audit Markdown to ${markdownFile}.`);
  }

  if (strict && report.completionStatus !== "complete") {
    process.exitCode = 1;
  }
}

async function runToolIo(options: SapToolIoOption[]) {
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

function buildReport(input: {
  config: PlatformConfigSummary;
  health: SapHealthSummary;
  readPreflight: SapReadPreflight;
  writePreflight: SapWritePreflight;
  readiness: Phase4Readiness;
  handoff: HandoffReport;
  evidenceStoreHealth: EvidenceStoreHealth;
  toolOptions: SapToolIoOption[];
  toolIoResults: SapToolIoResult[];
}): CompletionAuditReport {
  const toolIoFailed = input.toolIoResults
    .filter((result) => !result.check.ready || !result.executed || !result.result?.success || result.execution.realSapCalled)
    .map((result) => result.toolName);
  const gates = new Map(input.handoff.signOffGates.map((gate) => [gate.key, gate]));
  const missingTools = input.readiness.tools.filter((tool) => !tool.done).map((tool) => tool.toolName);
  const criteria: CompletionCriterion[] = [
    {
      key: "nonProductionTarget",
      label: "Active SAP target is DEV/Sandbox, not production",
      passed: input.config.sapSystem.environment !== "production" && Boolean(gates.get("nonProduction")?.passed),
      evidence: `${input.config.sapSystem.displayName} / Client ${input.config.sapSystem.client} / ${input.config.sapSystem.environment}`,
      requiredForCompletion: true
    },
    {
      key: "realSapHealth",
      label: "SAP SOAP/RFC health check is real-ready and healthy",
      passed: input.health.status === "healthy" && input.health.executionMode === "real-ready" && input.health.pingExecuted,
      evidence: `${input.health.status} / ${input.health.executionMode} / ${input.health.safeOperation}`,
      requiredForCompletion: true
    },
    {
      key: "readPreflight",
      label: "Real read/simulation preflight is ready",
      passed: input.readPreflight.ready && input.readPreflight.executionMode === "real-ready",
      evidence: `${input.readPreflight.executionMode}; ${input.readPreflight.nextAction}`,
      requiredForCompletion: true
    },
    {
      key: "toolIoContracts",
      label: "Every Business Tool sample passes safe IO contract",
      passed: toolIoFailed.length === 0 && input.toolIoResults.length === input.toolOptions.length,
      evidence: `${input.toolIoResults.length - toolIoFailed.length}/${input.toolOptions.length} Tool IO samples passed`,
      requiredForCompletion: true
    },
    {
      key: "toolEvidence",
      label: "Every MVP Business Tool has reviewed DEV/Sandbox evidence",
      passed: input.readiness.completed && input.handoff.readiness.completed,
      evidence: `${input.handoff.readiness.completedTools}/${input.handoff.readiness.totalTools} Tools complete`,
      requiredForCompletion: true
    },
    {
      key: "persistentEvidence",
      label: "Phase 4 evidence store is durable and reachable",
      passed:
        isEvidenceStoreHandoffReady(input.evidenceStoreHealth) &&
        input.readiness.evidenceStore.persistent &&
        Boolean(gates.get("persistentEvidence")?.passed),
      evidence: isEvidenceStoreHandoffReady(input.evidenceStoreHealth)
        ? `Evidence store: ${input.evidenceStoreHealth.driver}; schema reachable; ${input.evidenceStoreHealth.evidenceCount} records`
        : input.evidenceStoreHealth.nextAction,
      requiredForCompletion: true
    },
    {
      key: "realSapExecutor",
      label: "Active SAP executor is real-ready",
      passed: Boolean(gates.get("realSapExecutor")?.passed),
      evidence: gates.get("realSapExecutor")?.detail ?? "Handoff report did not include executor gate.",
      requiredForCompletion: true
    },
    {
      key: "paymentBoundary",
      label: "Payment remains proposal/status only",
      passed: !input.config.sapSystem.paymentExecutionEnabled && Boolean(gates.get("paymentBoundary")?.passed),
      evidence: input.config.sapSystem.paymentExecutionEnabled ? "Payment execution enabled." : "Direct payment execution disabled.",
      requiredForCompletion: true
    },
    {
      key: "handoffReady",
      label: "Phase 4 handoff report is ready for review",
      passed: input.handoff.handoffStatus === "ready-for-review",
      evidence: `${input.handoff.handoffStatus}; ${input.handoff.nextAction}`,
      requiredForCompletion: true
    }
  ];
  const failedCriteria = criteria.filter((criterion) => criterion.requiredForCompletion && !criterion.passed);
  const remainingActions = [
    ...failedCriteria.map((criterion) => `${criterion.label}: ${criterion.evidence}`),
    ...input.readiness.blockers
  ];

  return {
    generatedAt: new Date().toISOString(),
    apiBaseUrl,
    strict,
    phase: "Phase 4",
    completionStatus: failedCriteria.length === 0 ? "complete" : "not-complete",
    activeTarget: {
      systemKey: input.config.sapSystem.systemKey,
      displayName: input.config.sapSystem.displayName,
      environment: input.config.sapSystem.environment,
      client: input.config.sapSystem.client,
      mockMode: input.config.sapSystem.useMockTools,
      writeEnabled: input.config.sapSystem.writeEnabled,
      paymentExecutionEnabled: input.config.sapSystem.paymentExecutionEnabled
    },
    criteria,
    toolIo: {
      passed: input.toolIoResults.length - toolIoFailed.length,
      total: input.toolOptions.length,
      failedTools: toolIoFailed
    },
    evidence: {
      storeDriver: input.readiness.evidenceStore.driver,
      persistent: input.readiness.evidenceStore.persistent,
      reachable: input.evidenceStoreHealth.reachable,
      schemaReady: input.evidenceStoreHealth.schemaReady,
      completedTools: `${input.handoff.readiness.completedTools}/${input.handoff.readiness.totalTools}`,
      missingTools
    },
    remainingActions: [...new Set(remainingActions)]
  };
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

function renderMarkdown(report: CompletionAuditReport) {
  const criteriaRows = report.criteria
    .map((criterion) => `| ${criterion.label} | ${criterion.passed ? "Pass" : "Block"} | ${criterion.evidence.replace(/\|/g, "\\|")} |`)
    .join("\n");
  const remaining = report.remainingActions.length > 0 ? report.remainingActions.map((item) => `- ${item}`).join("\n") : "- none";

  return `# Phase 4 Completion Audit

Generated at: ${report.generatedAt}

Status: ${report.completionStatus}

Target: ${report.activeTarget.displayName} / Client ${report.activeTarget.client} / ${report.activeTarget.environment}

## Criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
${criteriaRows}

## Tool IO

- Passed: ${report.toolIo.passed}/${report.toolIo.total}
- Failed Tools: ${report.toolIo.failedTools.length > 0 ? report.toolIo.failedTools.join(", ") : "none"}

## Evidence

- Store: ${report.evidence.storeDriver} (${report.evidence.persistent ? "persistent" : "not persistent"})
- Reachable: ${report.evidence.reachable ? "yes" : "no"}
- Schema Ready: ${report.evidence.schemaReady ? "yes" : "no"}
- Completed Tools: ${report.evidence.completedTools}
- Missing Tools: ${report.evidence.missingTools.length > 0 ? report.evidence.missingTools.join(", ") : "none"}

## Remaining Actions

${remaining}
`;
}

function resolveRepoPath(filePath: string) {
  return isAbsolute(filePath) ? filePath : resolve(repoRoot, filePath);
}

function assertSafeText(value: string) {
  if (
    /BAPI_|RFC_|\/sap\/bc\/soap\/rfc/i.test(value) ||
    /"(password|apiKey|token|authorization)"\s*:/i.test(value) ||
    /Bearer\s+[A-Za-z0-9._-]+/i.test(value) ||
    /<\?xml|<soap|<\/soap|Authorization:/i.test(value)
  ) {
    throw new Error("Phase 4 completion audit contains unsafe SAP selector or secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
