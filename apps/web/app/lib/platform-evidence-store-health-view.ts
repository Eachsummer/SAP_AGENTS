import type { SapEvidenceStoreHealth } from "./platform-api";

export function buildEvidenceStoreHealthView(health: SapEvidenceStoreHealth) {
  if (health.handoffReady) {
    return {
      value: "Prisma 已就绪",
      detail: `证据表可访问 · ${health.evidenceCount} 条记录`,
      tone: "success" as const,
      warning: null
    };
  }
  if (health.driver === "memory") {
    return {
      value: "内存模式",
      detail: "运行可用 · 重启后证据丢失",
      tone: "warning" as const,
      warning: health.nextAction
    };
  }
  return {
    value: "Prisma 不可用",
    detail: "数据库或证据表不可访问",
    tone: "danger" as const,
    warning: health.nextAction
  };
}
