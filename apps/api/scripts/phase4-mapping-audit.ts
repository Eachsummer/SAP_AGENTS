import { writeFile } from "node:fs/promises";
import { sapBusinessTools } from "../src/sap/sap-tools.registry.js";
import { buildSapToolCall, listSapToolMappings } from "../src/sap/sap-tool-mapping.js";

type MappingAudit = {
  generatedAt: string;
  scope: "internal-sap-basis-review";
  totalTools: number;
  blockers: string[];
  allowlistSuggestion: string[];
  tools: {
    toolName: string;
    stage: string;
    riskLevel: string;
    defaultExecution: string;
    sapFunction: string;
    intent: "read" | "write";
    commitRequired: boolean;
    directPaymentExecutionAllowed: boolean;
    payloadTopLevelKeys: string[];
    samplePayloadChecks: string[];
  }[];
};

const jsonFile = process.env.PHASE4_MAPPING_AUDIT_JSON_FILE;
const markdownFile = process.env.PHASE4_MAPPING_AUDIT_MARKDOWN_FILE;
const strict = process.env.PHASE4_MAPPING_AUDIT_STRICT === "true";

function main() {
  const audit = buildAudit();
  assertSafeInternalAudit(audit);
  printAudit(audit);

  const writes: Promise<unknown>[] = [];
  if (jsonFile) {
    writes.push(writeFile(jsonFile, `${JSON.stringify(audit, null, 2)}\n`, "utf8"));
  }
  if (markdownFile) {
    writes.push(writeFile(markdownFile, renderMarkdown(audit), "utf8"));
  }

  Promise.all(writes)
    .then(() => {
      if (jsonFile) console.log(`Wrote SAP mapping audit JSON to ${jsonFile}.`);
      if (markdownFile) console.log(`Wrote SAP mapping audit Markdown to ${markdownFile}.`);
      if (strict && audit.blockers.length > 0) {
        console.error("Phase 4 mapping audit failed.");
        process.exitCode = 1;
      }
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}

function buildAudit(): MappingAudit {
  const mappings = listSapToolMappings();
  const blockers: string[] = [];
  const toolNames = sapBusinessTools.map((tool) => tool.name);
  const mappedNames = mappings.map((mapping) => mapping.toolName);

  for (const toolName of toolNames) {
    if (!mappedNames.includes(toolName)) blockers.push(`${toolName}: missing SAP mapping.`);
  }
  for (const mappingName of mappedNames) {
    if (!toolNames.includes(mappingName)) blockers.push(`${mappingName}: mapping has no registered Business Tool.`);
  }

  const tools = sapBusinessTools.map((tool) => {
    const mapping = mappings.find((item) => item.toolName === tool.name);
    if (!mapping) {
      return {
        toolName: tool.name,
        stage: tool.stage,
        riskLevel: tool.riskLevel,
        defaultExecution: tool.defaultExecution,
        sapFunction: "MISSING",
        intent: "write" as const,
        commitRequired: false,
        directPaymentExecutionAllowed: false,
        payloadTopLevelKeys: [],
        samplePayloadChecks: ["missing-mapping"]
      };
    }

    const call = buildSapToolCall(tool.name, sampleInputFor(tool.name));
    const payloadTopLevelKeys = Object.keys(call.payload).filter((key) => call.payload[key] !== undefined);
    const samplePayloadChecks = sampleChecks(tool.name, call.payload);
    if (call.allowsDirectPaymentExecution) blockers.push(`${tool.name}: direct payment execution is not allowed in Phase 4.`);
    if (tool.name === "simulate_goods_receipt" && call.commit) blockers.push("simulate_goods_receipt: simulation must not commit.");
    if (tool.name === "post_goods_receipt" && !call.commit) blockers.push("post_goods_receipt: posting must commit after SAP success.");
    if (tool.name === "post_goods_receipt" && payloadTopLevelKeys.includes("TESTRUN")) {
      blockers.push("post_goods_receipt: posting payload must not include TESTRUN.");
    }

    return {
      toolName: tool.name,
      stage: tool.stage,
      riskLevel: tool.riskLevel,
      defaultExecution: tool.defaultExecution,
      sapFunction: call.functionName,
      intent: call.intent,
      commitRequired: call.commit,
      directPaymentExecutionAllowed: call.allowsDirectPaymentExecution,
      payloadTopLevelKeys,
      samplePayloadChecks
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    scope: "internal-sap-basis-review",
    totalTools: tools.length,
    blockers,
    allowlistSuggestion: [...new Set(tools.map((tool) => tool.sapFunction).filter((name) => name !== "MISSING"))].sort(),
    tools
  };
}

function sampleInputFor(toolName: string): Record<string, unknown> {
  const samples: Record<string, Record<string, unknown>> = {
    create_purchase_requisition: {
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      deliveryDate: "2026-07-15"
    },
    create_purchase_order: {
      vendor: "100012",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      deliveryDate: "2026-12-15",
      documentType: "NB"
    },
    simulate_goods_receipt: {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    },
    post_goods_receipt: {
      purchaseOrderNumber: "4500001234",
      material: "HT-1000",
      quantity: 5,
      plant: "1000",
      storageLocation: "0001"
    },
    verify_invoice: {
      invoiceNumber: "INV-2026-0001",
      invoiceDate: "2026-07-15",
      purchaseOrderNumber: "4500001234",
      purchaseOrderItem: "00010",
      amount: 7140,
      currency: "EUR",
      quantity: 5,
      unit: "EA"
    },
    create_payment_proposal: {
      vendor: "100012",
      amount: 7140,
      currency: "EUR"
    },
    query_payment_status: {
      vendor: "100012",
      proposalId: "PAY-PROP-2026-0001"
    }
  };
  return samples[toolName] ?? {};
}

function sampleChecks(toolName: string, payload: Record<string, unknown>) {
  const checks: string[] = [];
  if (toolName === "create_purchase_order") {
    checks.push(payload.POHEADERX ? "po-header-flags-present" : "po-header-flags-missing");
    checks.push(payload.POITEMX ? "po-item-flags-present" : "po-item-flags-missing");
    checks.push(payload.POSCHEDULEX ? "po-schedule-flags-present" : "po-schedule-flags-missing");
  }
  if (toolName === "simulate_goods_receipt") {
    checks.push(payload.TESTRUN === "X" ? "simulation-testrun-present" : "simulation-testrun-missing");
  }
  if (toolName === "post_goods_receipt") {
    checks.push(Object.prototype.hasOwnProperty.call(payload, "TESTRUN") ? "posting-testrun-present" : "posting-testrun-omitted");
    checks.push(payload.GOODSMVT_HEADER ? "goods-movement-header-present" : "goods-movement-header-missing");
  }
  if (toolName === "verify_invoice") {
    checks.push(payload.ITEMDATA ? "invoice-po-item-reference-present" : "invoice-po-item-reference-missing");
  }
  if (toolName === "create_payment_proposal") {
    checks.push(payload.PROPOSAL_ONLY === "X" ? "proposal-only-flag-present" : "proposal-only-flag-missing");
  }
  if (toolName === "query_payment_status") {
    checks.push("read-only-status-query");
  }
  return checks;
}

function printAudit(audit: MappingAudit) {
  console.log(
    JSON.stringify(
      {
        scope: audit.scope,
        generatedAt: audit.generatedAt,
        totalTools: audit.totalTools,
        blockers: audit.blockers,
        allowlistSuggestion: audit.allowlistSuggestion,
        tools: audit.tools.map((tool) => ({
          toolName: tool.toolName,
          sapFunction: tool.sapFunction,
          intent: tool.intent,
          commitRequired: tool.commitRequired,
          directPaymentExecutionAllowed: tool.directPaymentExecutionAllowed,
          payloadTopLevelKeys: tool.payloadTopLevelKeys,
          samplePayloadChecks: tool.samplePayloadChecks
        }))
      },
      null,
      2
    )
  );
}

function renderMarkdown(audit: MappingAudit) {
  const toolRows = audit.tools
    .map(
      (tool) =>
        `| ${tool.toolName} | ${tool.stage} | ${tool.sapFunction} | ${tool.intent} | ${tool.commitRequired ? "yes" : "no"} | ${
          tool.directPaymentExecutionAllowed ? "yes" : "no"
        } | ${tool.payloadTopLevelKeys.join(", ")} |`
    )
    .join("\n");
  const allowlist = audit.allowlistSuggestion.map((item) => `- ${item}`).join("\n");
  const blockers = audit.blockers.length > 0 ? audit.blockers.map((item) => `- ${item}`).join("\n") : "- none";

  return [
    "# Phase 4 SAP Mapping Audit",
    "",
    `Generated at: ${audit.generatedAt}`,
    "",
    "This is an internal SAP Basis/developer review artifact. Do not expose raw SAP function names in Agent prompts, business-user pages, MCP descriptors, or frontend controls.",
    "",
    "## Tool Mapping",
    "",
    "| Business Tool | Stage | SAP Function | Intent | Commit | Direct Payment | Payload Keys |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    toolRows,
    "",
    "## Allowlist Suggestion",
    "",
    allowlist,
    "",
    "## Blockers",
    "",
    blockers,
    ""
  ].join("\n");
}

function assertSafeInternalAudit(audit: MappingAudit) {
  const value = JSON.stringify(audit);
  if (/<\?xml|<soap|<\/soap|Bearer\s+|password|apiKey|token|Authorization:/i.test(value)) {
    throw new Error("SAP mapping audit contains raw transport or secret-like content.");
  }
}

main();
