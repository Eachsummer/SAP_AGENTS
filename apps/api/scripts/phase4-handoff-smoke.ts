import { readFile, writeFile } from "node:fs/promises";

type EvidenceItem = {
  agentKey: "procure-flow";
  toolName: string;
  evidenceType: "read-smoke" | "simulation-smoke" | "write-validation";
  documentNumber?: string;
  documentYear?: string;
  message: string;
  reviewedBy: string;
  inputSummary?: Record<string, unknown>;
  notes?: string;
};

type HandoffReport = {
  handoffStatus: "ready-for-review" | "not-ready";
  evidenceStore: {
    driver: "memory" | "prisma";
    persistent: boolean;
    warning?: string;
  };
  readiness: {
    completed: boolean;
    completedTools: number;
    totalTools: number;
    blockers: string[];
  };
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

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const evidenceFile = process.env.PHASE4_EVIDENCE_FILE;
const useSampleEvidence = process.env.PHASE4_USE_SAMPLE_EVIDENCE === "true";
const markdownFile = process.env.PHASE4_HANDOFF_MARKDOWN_FILE;

async function main() {
  const evidenceItems = await loadEvidenceItems();
  if (evidenceItems.length > 0) {
    await postJson("/sap-phase4-evidence/import-batch", { items: evidenceItems });
    console.log(`Imported ${evidenceItems.length} reviewed Phase 4 evidence item(s).`);
  } else {
    console.log("No evidence file provided. Checking existing Phase 4 handoff report only.");
  }

  const report = await getJson<HandoffReport>("/sap-phase4-handoff-report");
  assertSafeReport(report);
  printReport(report);

  if (markdownFile) {
    const markdown = await getText("/sap-phase4-handoff-report/markdown");
    assertSafeText(markdown);
    await writeFile(markdownFile, markdown, "utf8");
    console.log(`Wrote sanitized Phase 4 handoff markdown to ${markdownFile}.`);
  }

  if (report.handoffStatus !== "ready-for-review") {
    console.error(
      "Phase 4 handoff is not ready. Use a persistent evidence store and import reviewed DEV/Sandbox evidence before sign-off."
    );
    process.exitCode = 1;
  }
}

async function loadEvidenceItems(): Promise<EvidenceItem[]> {
  if (evidenceFile) {
    const parsed = JSON.parse(await readFile(evidenceFile, "utf8")) as { items?: EvidenceItem[] } | EvidenceItem[];
    return Array.isArray(parsed) ? parsed : (parsed.items ?? []);
  }
  return useSampleEvidence ? sampleEvidenceItems() : [];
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

async function getText(path: string): Promise<string> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: adminHeaders()
  });
  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status} ${await response.text()}`);
  }
  return response.text();
}

function adminHeaders() {
  return {
    "x-sap-agent-role": "admin",
    "x-sap-agent-account": account
  };
}

function assertSafeReport(report: HandoffReport) {
  assertSafeText(JSON.stringify(report));
}

function assertSafeText(value: string) {
  if (/BAPI_|RFC_|\/sap\/bc\/soap\/rfc|password|apiKey["]|token|Authorization/i.test(value)) {
    throw new Error("Phase 4 handoff report contains unsafe SAP selector or secret-like content.");
  }
}

function printReport(report: HandoffReport) {
  console.log(
    JSON.stringify(
      {
        handoffStatus: report.handoffStatus,
        evidenceStore: report.evidenceStore,
        completedTools: `${report.readiness.completedTools}/${report.readiness.totalTools}`,
        blockers: report.readiness.blockers,
        signOffGates: report.signOffGates.map((gate) => ({
          key: gate.key,
          passed: gate.passed,
          detail: gate.detail
        })),
        tools: report.tools.map((tool) => ({
          toolName: tool.toolName,
          done: tool.done,
          latestEvidenceId: tool.latestEvidenceId
        })),
        nextAction: report.nextAction
      },
      null,
      2
    )
  );
}

function sampleEvidenceItems(): EvidenceItem[] {
  return [
    ["create_purchase_requisition", "write-validation", "1000000010"],
    ["create_purchase_order", "write-validation", "4500001234"],
    ["simulate_goods_receipt", "simulation-smoke", "GR-SIM-DEV-OK"],
    ["post_goods_receipt", "write-validation", "5000012345"],
    ["verify_invoice", "write-validation", "5105600010"],
    ["create_payment_proposal", "write-validation", "PAY-PROP-2026-0001"],
    ["query_payment_status", "read-smoke", "PAY-PROP-2026-0001"]
  ].map(([toolName, evidenceType, documentNumber]) => ({
    agentKey: "procure-flow",
    toolName,
    evidenceType: evidenceType as EvidenceItem["evidenceType"],
    documentNumber,
    message: `${toolName} reviewed in DEV/Sandbox.`,
    reviewedBy: account,
    inputSummary: {
      validationSource: "phase4-handoff-smoke-sample",
      businessTool: toolName
    }
  }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
