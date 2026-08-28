import { describe, expect, it } from "vitest";
import { isEvidenceStoreHandoffReady } from "../sap-evidence-store-handoff.js";

describe("Phase 4 evidence store handoff gate", () => {
  it("passes only when persistent storage and its schema are reachable", () => {
    expect(
      isEvidenceStoreHandoffReady({
        persistent: true,
        reachable: true,
        schemaReady: true,
        handoffReady: true
      })
    ).toBe(true);
    expect(
      isEvidenceStoreHandoffReady({
        persistent: true,
        reachable: false,
        schemaReady: true,
        handoffReady: false
      })
    ).toBe(false);
    expect(
      isEvidenceStoreHandoffReady({
        persistent: false,
        reachable: true,
        schemaReady: true,
        handoffReady: false
      })
    ).toBe(false);
  });
});
