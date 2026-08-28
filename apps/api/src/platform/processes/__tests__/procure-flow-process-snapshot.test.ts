import { describe, expect, it } from "vitest";
import { normalizeProcureFlowProcessSnapshot } from "../procure-flow-process-snapshot.js";

function legacyProcess(currentStage = "GR", currentStatus = "WaitingUser") {
  return {
    id: "PF-LEGACY-001",
    agentKey: "procure-flow",
    agentDisplayName: "SAP ProcureFlow Agent",
    requester: { domainAccount: "corp\\buyer" },
    currentStage,
    currentStatus,
    stages: {
      [currentStage]: {
        stage: currentStage,
        status: currentStatus,
        input: { quantity: 5 },
        missingFields: [],
        validation: null,
        confirmation:
          currentStatus === "WaitingUser"
            ? { status: "pending", requiredReason: "Business confirmation required", preview: { quantity: 5 } }
            : null,
        sapResult: null
      }
    },
    context: {},
    auditLog: [],
    createdAt: "2026-06-08T01:00:00.000Z",
    updatedAt: "2026-06-08T02:00:00.000Z"
  };
}

describe("legacy ProcureFlow snapshot normalization", () => {
  it("adds only deterministic structural defaults for a pending legacy row", () => {
    const normalized = normalizeProcureFlowProcessSnapshot(legacyProcess());

    expect(normalized).toMatchObject({
      revision: 0,
      overallStatus: "NeedsConfirmation",
      conversationMessages: [],
      stages: {
        GR: {
          inputVersion: 0,
          confirmation: { previewVersion: 0 },
          sapResult: null
        }
      }
    });
  });

  it("derives process progress without inventing completion or SAP results", () => {
    const normalized = normalizeProcureFlowProcessSnapshot(legacyProcess("PR", "Done"));

    expect(normalized.overallStatus).toBe("InProgress");
    expect(normalized.stages.PR?.status).toBe("Done");
    expect(normalized.stages.PR?.sapResult).toBeNull();
  });
});
