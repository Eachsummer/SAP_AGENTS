import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";

type SapToolIoOption = {
  agentKey: "procure-flow";
  toolName: string;
  label: string;
  stage: string;
  riskLevel: string;
  defaultExecution: string;
  intent: "read" | "write";
  commitRequired: boolean;
  requiresHumanConfirmation: boolean;
  sampleInput: Record<string, unknown>;
};

type ExportedToolSample = {
  agentKey: string;
  toolName: string;
  label: string;
  stage: string;
  intent: "read" | "write";
  riskLevel: string;
  defaultExecution: string;
  requiresHumanConfirmation: boolean;
  commitRequired: boolean;
  reviewedFor: string;
  input: Record<string, unknown>;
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

type ToolSampleResult = {
  toolName: string;
  sampleFile: string;
  metadataMatched: boolean;
  checkReady: boolean;
  executed: boolean;
  success: boolean;
  documentNumber?: string;
  durationMs: number;
  issues: string[];
};

type ToolSampleReport = {
  generatedAt: string;
  apiBaseUrl: string;
  inputDir: string;
  total: number;
  passed: number;
  failed: number;
  tools: ToolSampleResult[];
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const repoRoot = process.env.INIT_CWD || resolve(process.cwd(), "../..");
const inputDir = resolveRepoPath(process.env.PHASE4_TOOL_INPUTS_DIR || "docs/sap/phase4-tool-inputs");
const jsonFile = process.env.PHASE4_TOOL_IO_SAMPLES_JSON_FILE;
const markdownFile = process.env.PHASE4_TOOL_IO_SAMPLES_MARKDOWN_FILE;

async function main() {
  const options = await getJson<SapToolIoOption[]>("/sap-tool-io-test/options");
  const tools: ToolSampleResult[] = [];

  for (const option of options) {
    const sampleFile = `${option.toolName}.sample.json`;
    const sample = await readSample(sampleFile);
    const issues = validateSample(option, sample);
    const result = await runIoTest(option, sample.input);

    if (!result.check.ready) issues.push(`check not ready: ${result.check.missingFields.join(", ") || "unknown missing fields"}`);
    if (!result.executed) issues.push("Tool did not execute after check.");
    if (!result.result?.success) issues.push("Tool IO result was not successful.");
    if (result.execution.realSapCalled) issues.push("Tool IO sample test must not call real SAP.");
    if (result.execution.sapIntent !== option.intent) issues.push(`Intent mismatch in execution: ${result.execution.sapIntent}`);
    if (result.execution.commitRequired !== option.commitRequired) issues.push("Commit requirement mismatch in execution.");

    tools.push({
      toolName: option.toolName,
      sampleFile,
      metadataMatched: issues.length === 0 || !issues.some((issue) => issue.includes("metadata")),
      checkReady: result.check.ready,
      executed: result.executed,
      success: Boolean(result.result?.success),
      documentNumber: result.result?.documentNumber,
      durationMs: result.durationMs,
      issues
    });
  }

  const failed = tools.filter((tool) => tool.issues.length > 0);
  const report: ToolSampleReport = {
    generatedAt: new Date().toISOString(),
    apiBaseUrl,
    inputDir,
    total: tools.length,
    passed: tools.length - failed.length,
    failed: failed.length,
    tools
  };

  assertSafeText(JSON.stringify(report));
  console.log(JSON.stringify({ total: report.total, passed: report.passed, failed: report.failed, tools: report.tools }, null, 2));

  if (jsonFile) {
    await writeFile(resolveRepoPath(jsonFile), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Wrote Tool IO sample JSON report to ${jsonFile}.`);
  }
  if (markdownFile) {
    const markdown = renderMarkdown(report);
    assertSafeText(markdown);
    await writeFile(resolveRepoPath(markdownFile), markdown, "utf8");
    console.log(`Wrote Tool IO sample Markdown report to ${markdownFile}.`);
  }

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

async function readSample(fileName: string): Promise<ExportedToolSample> {
  const filePath = resolve(inputDir, fileName);
  const parsed = JSON.parse(await readFile(filePath, "utf8")) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${fileName} must contain a JSON object.`);
  }
  const sample = parsed as ExportedToolSample;
  if (!sample.input || typeof sample.input !== "object" || Array.isArray(sample.input)) {
    throw new Error(`${fileName} must contain an input object.`);
  }
  assertSafeText(JSON.stringify(sample));
  return sample;
}

function validateSample(option: SapToolIoOption, sample: ExportedToolSample) {
  const issues: string[] = [];
  if (sample.agentKey !== option.agentKey) issues.push("metadata agentKey mismatch");
  if (sample.toolName !== option.toolName) issues.push("metadata toolName mismatch");
  if (sample.stage !== option.stage) issues.push("metadata stage mismatch");
  if (sample.intent !== option.intent) issues.push("metadata intent mismatch");
  if (sample.riskLevel !== option.riskLevel) issues.push("metadata riskLevel mismatch");
  if (sample.defaultExecution !== option.defaultExecution) issues.push("metadata defaultExecution mismatch");
  if (sample.requiresHumanConfirmation !== option.requiresHumanConfirmation) issues.push("metadata human confirmation mismatch");
  if (sample.commitRequired !== option.commitRequired) issues.push("metadata commit requirement mismatch");
  return issues;
}

async function runIoTest(option: SapToolIoOption, input: Record<string, unknown>) {
  return postJson<SapToolIoResult>("/sap-tool-io-test", {
    agentKey: option.agentKey,
    toolName: option.toolName,
    input,
    actor: account
  });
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

function renderMarkdown(report: ToolSampleReport) {
  const rows = report.tools
    .map(
      (tool) =>
        `| ${tool.toolName} | ${tool.sampleFile} | ${tool.checkReady ? "yes" : "no"} | ${tool.executed ? "yes" : "no"} | ${
          tool.success ? "pass" : "fail"
        } | ${tool.issues.length > 0 ? tool.issues.join("; ") : "none"} |`
    )
    .join("\n");

  return `# Phase 4 Tool IO Sample Report

Generated at: ${report.generatedAt}

Input directory: \`${report.inputDir}\`

Passed: ${report.passed}/${report.total}

| Business Tool | Sample File | Check Ready | Executed | Result | Issues |
| --- | --- | --- | --- | --- | --- |
${rows}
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
    throw new Error("Tool IO sample report contains unsafe SAP selector or secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
