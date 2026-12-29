export interface RedeemCodeEntry {
  code: string;
  title?: string;
  rewards?: string;
  publishedAt?: string;
  expiresAt: string;
  postId?: string;
}

export interface RedeemCodesData {
  schemaVersion: number;
  syncedAt: string;
  source: {
    author?: string;
    platform: string;
    profileUrl?: string;
  };
  codes: RedeemCodeEntry[];
}

export function isCodeActive(entry: RedeemCodeEntry, nowMs = Date.now()): boolean {
  if (!entry.expiresAt) return false;
  const expMs = Date.parse(entry.expiresAt);
  if (Number.isNaN(expMs)) return false;
  return expMs >= nowMs;
}
