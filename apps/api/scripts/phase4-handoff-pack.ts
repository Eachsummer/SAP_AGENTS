import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

type HandoffReport = {
  generatedAt: string;
  handoffStatus: "ready-for-review" | "not-ready";
  system: {
    systemKey: string;
    displayName: string;
    environment: string;
    client: string;
  };
  evidenceStore: {
    driver: string;
    persistent: boolean;
    warning?: string;
  };
  readiness: {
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
  nextAction: string;
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const strict = process.env.PHASE4_HANDOFF_PACK_STRICT === "true";
const packDir =
  process.env.PHASE4_HANDOFF_DIR ?? path.join("/tmp", `sap-agent-phase4-handoff-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}`);

async function main() {
  await mkdir(packDir, { recursive: true });

  const handoff = await getJson<HandoffReport>("/sap-phase4-handoff-report");
  const handoffMarkdown = await getText("/sap-phase4-handoff-report/markdown");
  assertSafeExternalText(JSON.stringify(handoff));
  assertSafeExternalText(handoffMarkdown);

  await writeJson("handoff-report.json", handoff);
  await writeText("handoff-report.md", handoffMarkdown);

  runScript("phase4:status:audit", {
    PHASE4_AUDIT_JSON_FILE: path.join(packDir, "status-audit.json"),
    PHASE4_AUDIT_MARKDOWN_FILE: path.join(packDir, "status-audit.md")
  });
  runScript("phase4:mapping:audit", {
    PHASE4_MAPPING_AUDIT_JSON_FILE: path.join(packDir, "mapping-audit.internal.json"),
    PHASE4_MAPPING_AUDIT_MARKDOWN_FILE: path.join(packDir, "mapping-audit.internal.md"),
    PHASE4_MAPPING_AUDIT_STRICT: "true"
  });
  runScript("phase4:evidence:template", {
    PHASE4_EVIDENCE_TEMPLATE_FILE: path.join(packDir, "reviewed-evidence.template.json")
  });
  runScript("phase4:tool-inputs:export", {
    PHASE4_TOOL_INPUTS_DIR: path.join(packDir, "tool-inputs")
  });
  runScript("phase4:tool-io:samples", {
    PHASE4_TOOL_INPUTS_DIR: path.join(packDir, "tool-inputs"),
    PHASE4_TOOL_IO_SAMPLES_JSON_FILE: path.join(packDir, "tool-io-samples.json"),
    PHASE4_TOOL_IO_SAMPLES_MARKDOWN_FILE: path.join(packDir, "tool-io-samples.md")
  });
  runScript("phase4:completion:audit", {
    PHASE4_COMPLETION_AUDIT_JSON_FILE: path.join(packDir, "completion-audit.json"),
    PHASE4_COMPLETION_AUDIT_MARKDOWN_FILE: path.join(packDir, "completion-audit.md")
  });

  await writeText("README.md", renderReadme(handoff));
  await writeJson("manifest.json", {
    generatedAt: new Date().toISOString(),
    apiBaseUrl,
    packDir,
    strict,
    handoffStatus: handoff.handoffStatus,
    files: [
      "README.md",
      "manifest.json",
      "handoff-report.json",
      "handoff-report.md",
      "status-audit.json",
      "status-audit.md",
      "mapping-audit.internal.json",
      "mapping-audit.internal.md",
      "reviewed-evidence.template.json",
      "tool-inputs/",
      "tool-io-samples.json",
      "tool-io-samples.md",
      "completion-audit.json",
      "completion-audit.md"
    ]
  });

  console.log(
    JSON.stringify(
      {
        packDir,
        handoffStatus: handoff.handoffStatus,
        completedTools: `${handoff.readiness.completedTools}/${handoff.readiness.totalTools}`,
        evidenceStore: handoff.evidenceStore,
        gates: handoff.signOffGates.map((gate) => ({ key: gate.key, passed: gate.passed })),
        nextAction: handoff.nextAction
      },
      null,
      2
    )
  );

  if (strict && handoff.handoffStatus !== "ready-for-review") {
    console.error("Phase 4 handoff pack generated, but strict mode failed because handoff is not ready-for-review.");
    process.exitCode = 1;
  }
}

function runScript(scriptName: string, env: Record<string, string>) {
  const result = spawnSync("npm", ["run", scriptName], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ...env,
      PHASE4_API_BASE_URL: apiBaseUrl,
      PHASE4_ACTOR: account
    },
    encoding: "utf8"
  });

  if (result.status !== 0) {
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    throw new Error(`${scriptName} failed:\n${output}`);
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

async function getText(route: string): Promise<string> {
  const response = await fetch(`${apiBaseUrl}${route}`, {
    headers: adminHeaders()
  });
  if (!response.ok) {
    throw new Error(`${route} failed: ${response.status} ${await response.text()}`);
  }
  return response.text();
}

function adminHeaders() {
  return {
    "x-sap-agent-role": "admin",
    "x-sap-agent-account": account
  };
}

async function writeJson(fileName: string, value: unknown) {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  assertSafeExternalText(text);
  await writeText(fileName, text);
}

async function writeText(fileName: string, text: string) {
  await writeFile(path.join(packDir, fileName), text, "utf8");
}

function renderReadme(handoff: HandoffReport) {
  const gateLines = handoff.signOffGates.map((gate) => `- ${gate.passed ? "PASS" : "BLOCK"} ${gate.label}: ${gate.detail}`).join("\n");
  const blockerLines = handoff.readiness.blockers.length > 0 ? handoff.readiness.blockers.map((item) => `- ${item}`).join("\n") : "- none";
  return [
    "# SAP Agent Platform Phase 4 Handoff Pack",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "## Status",
    "",
    `- Handoff status: ${handoff.handoffStatus}`,
    `- SAP target: ${handoff.system.displayName} / Client ${handoff.system.client} / ${handoff.system.environment}`,
    `- Evidence store: ${handoff.evidenceStore.driver} (${handoff.evidenceStore.persistent ? "persistent" : "not persistent"})`,
    `- Completed Tools: ${handoff.readiness.completedTools}/${handoff.readiness.totalTools}`,
    "",
    "## Sign-off Gates",
    "",
    gateLines,
    "",
    "## Remaining Blockers",
    "",
    blockerLines,
    "",
    "## Files",
    "",
    "- `handoff-report.md`: sanitized Phase 4 sign-off report.",
    "- `status-audit.md`: daily diagnostic summary for health, preflight, Tool IO, readiness, and handoff gates.",
    "- `mapping-audit.internal.md`: internal SAP Basis/developer mapping and allowlist review. Do not expose this file to business users or Agents.",
    "- `reviewed-evidence.template.json`: worksheet for SAP/business reviewers. It is not import-ready until template values are replaced and `templateOnly` is removed.",
    "- `tool-inputs/`: safe editable sample inputs for each first-version Business Tool.",
    "- `tool-io-samples.md`: verification that each sample input runs through the Business Tool IO contract.",
    "- `completion-audit.md`: requirement-by-requirement Phase 4 completion audit.",
    "",
    "## Next Action",
    "",
    handoff.nextAction,
    ""
  ].join("\n");
}

function assertSafeExternalText(value: string) {
  if (/"(password|apiKey|token|authorization)"\s*:/i.test(value) || /Bearer\s+[A-Za-z0-9._-]+/i.test(value) || /<\?xml|<soap|<\/soap/i.test(value)) {
    throw new Error("Phase 4 handoff pack contains secret-like or raw transport content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
