import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { listSapToolIoTestOptions } from "../src/sap/sap-tool-io-test.service.js";

const defaultOutputDir = "docs/sap/phase4-tool-inputs";

type ExportedToolInput = {
  agentKey: string;
  toolName: string;
  label: string;
  stage: string;
  intent: string;
  riskLevel: string;
  defaultExecution: string;
  requiresHumanConfirmation: boolean;
  commitRequired: boolean;
  reviewedFor: "mock-io-test" | "dev-sandbox-real-smoke" | "dev-sandbox-write-validation";
  input: Record<string, unknown>;
};

async function main() {
  const repoRoot = process.env.INIT_CWD || resolve(process.cwd(), "../..");
  const outputDir = resolve(repoRoot, process.env.PHASE4_TOOL_INPUTS_DIR || defaultOutputDir);
  await mkdir(outputDir, { recursive: true });

  const options = listSapToolIoTestOptions();
  const exportedAt = new Date().toISOString();
  const files: Array<{ toolName: string; fileName: string; intent: string; requiresHumanConfirmation: boolean }> = [];

  for (const option of options) {
    const fileName = `${option.toolName}.sample.json`;
    const payload: ExportedToolInput = {
      agentKey: option.agentKey,
      toolName: option.toolName,
      label: option.label,
      stage: option.stage,
      intent: option.intent,
      riskLevel: option.riskLevel,
      defaultExecution: option.defaultExecution,
      requiresHumanConfirmation: option.requiresHumanConfirmation,
      commitRequired: option.commitRequired,
      reviewedFor: option.intent === "write" ? "dev-sandbox-write-validation" : "dev-sandbox-real-smoke",
      input: option.sampleInput
    };

    assertSafePayload(payload);
    await writeFile(resolve(outputDir, fileName), `${JSON.stringify(payload, null, 2)}\n`);
    files.push({
      toolName: option.toolName,
      fileName,
      intent: option.intent,
      requiresHumanConfirmation: option.requiresHumanConfirmation
    });
  }

  const manifest = {
    generatedAt: exportedAt,
    outputDir,
    count: files.length,
    files,
    usage: {
      ioTest: "Copy the input object into POST /sap-tool-io-test or use the Admin Platform Capabilities Tool test button.",
      readSmoke: "Use read/simulation Tool inputs only after /platform-config/sap-read-preflight and /sap-health are ready.",
      writeValidation:
        "Review and edit one write-intent input file, then run PHASE4_WRITE_TOOL=<tool> PHASE4_WRITE_INPUT_FILE=<file> PHASE4_WRITE_ACK=DEV_SANDBOX_WRITE_VALIDATION npm run phase4:real-write:validate."
    },
    boundaries: [
      "These files are reviewed sample inputs, not SAP credentials.",
      "Do not add passwords, API keys, tokens, Authorization headers, raw XML, or arbitrary SAP function selectors.",
      "Payment remains proposal/status only and must not become direct payment execution."
    ]
  };

  await writeFile(resolve(outputDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(resolve(outputDir, "README.md"), buildReadme(files, exportedAt));

  console.log(JSON.stringify({ outputDir, count: files.length, files }, null, 2));
}

function buildReadme(files: Array<{ toolName: string; fileName: string; intent: string; requiresHumanConfirmation: boolean }>, exportedAt: string) {
  const rows = files
    .map((file) => `| \`${file.toolName}\` | \`${file.fileName}\` | ${file.intent} | ${file.requiresHumanConfirmation ? "yes" : "no"} |`)
    .join("\n");

  return `# Phase 4 Tool Input Samples

Generated at: ${exportedAt}

These files provide safe, editable sample inputs for ProcureFlow Business Tool IO tests and DEV/Sandbox validation. They are not production data and must not contain SAP passwords, LLM API keys, raw XML, Authorization headers, or arbitrary SAP function selectors.

| Business Tool | File | Intent | Human Confirmation |
| --- | --- | --- | --- |
${rows}

## How To Use

1. For mock IO validation, copy the \`input\` object into the Admin Platform Capabilities Tool test panel or \`POST /sap-tool-io-test\`.
2. For real read/simulation smoke, run \`npm run phase4:real-smoke:read\` after the selected SAP DEV/Sandbox system is real-ready.
3. For one reviewed write validation, edit a single write-intent file and run:

\`\`\`bash
PHASE4_WRITE_TOOL=create_purchase_requisition \\
PHASE4_WRITE_INPUT_FILE=docs/sap/phase4-tool-inputs/create_purchase_requisition.sample.json \\
PHASE4_WRITE_ACK=DEV_SANDBOX_WRITE_VALIDATION \\
npm run phase4:real-write:validate
\`\`\`

Payment remains proposal/status only. These samples do not enable direct payment execution.
`;
}

function assertSafePayload(payload: unknown) {
  const text = JSON.stringify(payload);
  if (/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey|token|Authorization|Bearer\s+/i.test(text)) {
    throw new Error("Generated Tool input sample contains unsafe SAP selector or secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
