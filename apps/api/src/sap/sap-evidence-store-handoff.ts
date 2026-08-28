export type EvidenceStoreHandoffSummary = {
  persistent: boolean;
  reachable: boolean;
  schemaReady: boolean;
  handoffReady: boolean;
};

export function isEvidenceStoreHandoffReady(summary: EvidenceStoreHandoffSummary) {
  return summary.persistent && summary.reachable && summary.schemaReady && summary.handoffReady;
}
