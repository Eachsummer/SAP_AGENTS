import { writeFile } from "node:fs/promises";

type Phase4Readiness = {
  systemKey: string;
  displayName: string;
  client: string;
  environment: string;
  tools: {
    agentKey: "procure-flow";
    toolName: string;
    stage: string;
    riskLevel: string;
    requiredEvidence: "read-smoke" | "simulation-smoke" | "write-validation";
    nextAction: string;
  }[];
};

type EvidenceTemplate = {
  metadata: {
    templateOnly: true;
    generatedAt: string;
    generatedBy: string;
    apiBaseUrl: string;
    sapTarget: {
      systemKey: string;
      displayName: string;
      client: string;
      environment: string;
    };
    instructions: string[];
  };
  items: {
    agentKey: "procure-flow";
    toolName: string;
    evidenceType: "read-smoke" | "simulation-smoke" | "write-validation";
    documentNumber?: string;
    documentYear?: string;
    message: string;
    reviewedBy: string;
    inputSummary: Record<string, unknown>;
    notes: string;
  }[];
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";
const outputFile = process.env.PHASE4_EVIDENCE_TEMPLATE_FILE ?? "/tmp/phase4-reviewed-evidence.template.json";

async function main() {
  const readiness = await getJson<Phase4Readiness>("/sap-phase4-readiness");
  if (readiness.environment === "production") {
    throw new Error("Refusing to generate Phase 4 evidence template for a production SAP target.");
  }

  const template = buildTemplate(readiness);
  assertSafeText(JSON.stringify(template));
  await writeFile(outputFile, `${JSON.stringify(template, null, 2)}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        outputFile,
        systemKey: readiness.systemKey,
        client: readiness.client,
        environment: readiness.environment,
        items: template.items.length,
        templateOnly: true,
        nextAction:
          "Send this worksheet to SAP/business reviewers, replace all TEMPLATE values with reviewed DEV/Sandbox evidence, remove templateOnly from each inputSummary, then import through phase4:handoff:smoke."
      },
      null,
      2
    )
  );
}

function buildTemplate(readiness: Phase4Readiness): EvidenceTemplate {
  return {
    metadata: {
      templateOnly: true,
      generatedAt: new Date().toISOString(),
      generatedBy: account,
      apiBaseUrl,
      sapTarget: {
        systemKey: readiness.systemKey,
        displayName: readiness.displayName,
        client: readiness.client,
        environment: readiness.environment
      },
      instructions: [
        "This file is a worksheet for reviewed DEV/Sandbox evidence, not proof by itself.",
        "Replace TEMPLATE document numbers, messages, reviewer, notes, and input summaries with real reviewed evidence.",
        "Remove inputSummary.templateOnly before importing. The API rejects templateOnly evidence by design.",
        "Do not add raw BAPI/RFC names, SOAP/XML, passwords, API keys, tokens, or Authorization headers.",
        "Payment evidence must remain proposal/status only and must not describe direct payment execution."
      ]
    },
    items: readiness.tools.map((tool) => ({
      agentKey: tool.agentKey,
      toolName: tool.toolName,
      evidenceType: tool.requiredEvidence,
      documentNumber: defaultDocumentNumber(tool.toolName),
      documentYear: tool.stage === "GR" || tool.stage === "IV" ? new Date().getFullYear().toString() : undefined,
      message: `${tool.toolName} TEMPLATE reviewed in ${readiness.displayName} / Client ${readiness.client}.`,
      reviewedBy: "corp\\sap.validator",
      inputSummary: {
        templateOnly: true,
        validationSource: "generated-phase4-evidence-template",
        sapSystemKey: readiness.systemKey,
        sapClient: readiness.client,
        businessTool: tool.toolName,
        stage: tool.stage,
        riskLevel: tool.riskLevel,
        expectedEvidence: tool.requiredEvidence,
        reviewerAction: tool.nextAction
      },
      notes: "TEMPLATE ONLY: replace with SAP/business reviewer note before import."
    }))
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

function adminHeaders() {
  return {
    "x-sap-agent-role": "admin",
    "x-sap-agent-account": account
  };
}

function defaultDocumentNumber(toolName: string) {
  const values: Record<string, string> = {
    create_purchase_requisition: "TEMPLATE-PR-NUMBER",
    create_purchase_order: "TEMPLATE-PO-NUMBER",
    simulate_goods_receipt: "TEMPLATE-GR-SIMULATION-ID",
    post_goods_receipt: "TEMPLATE-MATERIAL-DOCUMENT",
    verify_invoice: "TEMPLATE-INVOICE-DOCUMENT",
    create_payment_proposal: "TEMPLATE-PAYMENT-PROPOSAL",
    query_payment_status: "TEMPLATE-PAYMENT-STATUS"
  };
  return values[toolName] ?? "TEMPLATE-DOCUMENT";
}

function assertSafeText(value: string) {
  if (
    /BAPI_|RFC_|\/sap\/bc\/soap\/rfc/i.test(value) ||
    /"(password|apiKey|token|authorization)"\s*:/i.test(value) ||
    /Bearer\s+[A-Za-z0-9._-]+/i.test(value) ||
    /<\?xml|<soap|<\/soap|Authorization:/i.test(value)
  ) {
    throw new Error("Generated evidence template contains unsafe SAP selector or secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
