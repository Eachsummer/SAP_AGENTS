import { isEvidenceStoreHandoffReady } from "../src/sap/sap-evidence-store-handoff.js";

type EvidenceStoreHealth = {
  status: "ready" | "degraded" | "error";
  driver: "memory" | "prisma";
  persistent: boolean;
  reachable: boolean;
  schemaReady: boolean;
  evidenceCount: number;
  handoffReady: boolean;
  checkedAt: string;
  nextAction: string;
};

const apiBaseUrl = process.env.PHASE4_API_BASE_URL ?? "http://localhost:4000";
const account = process.env.PHASE4_ACTOR ?? "corp\\platform.admin";

async function main() {
  const response = await fetch(`${apiBaseUrl}/sap-evidence-store-health`, {
    headers: {
      "x-sap-agent-role": "admin",
      "x-sap-agent-account": account
    }
  });
  if (!response.ok) {
    throw new Error(`Evidence store health check failed: ${response.status} ${await response.text()}`);
  }

  const health = (await response.json()) as EvidenceStoreHealth;
  assertSafeResult(health);
  console.log(JSON.stringify(health, null, 2));

  if (!isEvidenceStoreHandoffReady(health)) {
    console.error(`Phase 4 evidence storage is not ready for handoff. ${health.nextAction}`);
    process.exitCode = 1;
  }
}

function assertSafeResult(value: EvidenceStoreHealth) {
  const serialized = JSON.stringify(value);
  if (/password|apiKey|token|authorization|postgres:\/\/|Bearer\s+/i.test(serialized)) {
    throw new Error("Evidence store health response contains secret-like content.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
