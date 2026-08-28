import { describe, expect, it } from "vitest";
import { buildEvidenceStoreHealthView } from "./platform-evidence-store-health-view";

describe("Phase 4 evidence store health view", () => {
  it("summarizes a reachable Prisma store for administrators", () => {
    expect(
      buildEvidenceStoreHealthView({
        status: "ready",
        driver: "prisma",
        persistent: true,
        reachable: true,
        schemaReady: true,
        evidenceCount: 7,
        handoffReady: true,
        checkedAt: "2026-07-15T00:00:00.000Z",
        nextAction: "Persistent Phase 4 evidence storage is reachable."
      })
    ).toEqual({
      value: "Prisma 已就绪",
      detail: "证据表可访问 · 7 条记录",
      tone: "success",
      warning: null
    });
  });

  it("makes memory mode and unreachable storage visible without leaking technical secrets", () => {
    const memory = buildEvidenceStoreHealthView({
      status: "degraded",
      driver: "memory",
      persistent: false,
      reachable: true,
      schemaReady: true,
      evidenceCount: 0,
      handoffReady: false,
      checkedAt: "2026-07-15T00:00:00.000Z",
      nextAction: "Enable persistent storage."
    });
    const error = buildEvidenceStoreHealthView({
      status: "error",
      driver: "prisma",
      persistent: true,
      reachable: false,
      schemaReady: false,
      evidenceCount: 0,
      handoffReady: false,
      checkedAt: "2026-07-15T00:00:00.000Z",
      nextAction: "Verify database configuration."
    });

    expect(memory).toMatchObject({ value: "内存模式", tone: "warning", warning: "Enable persistent storage." });
    expect(error).toMatchObject({ value: "Prisma 不可用", tone: "danger", warning: "Verify database configuration." });
    expect(JSON.stringify({ memory, error })).not.toMatch(/postgres:\/\/|password|apiKey|token|Authorization/i);
  });
});
