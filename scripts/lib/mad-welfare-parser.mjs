/**
 * Deterministic parser for GameKee M.A.D. welfare codes API payload:
 * GET https://www.gamekee.com/api/homepage/{gameKey}/display -> config.benefits
 *
 * Excludes permanent / non-expiring codes (expiresAt === null), keeping only
 * time-limited active codes plus at most `maxExpired` latest expired entries.
 */

function toPublishedIso(dateStr, updatedAt) {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return `${dateStr}T00:00:00+08:00`;
  }
  if (updatedAt) return String(updatedAt);
  return undefined;
}

export function parseMadWelfareBenefits(apiPayload, maxExpired = 1, nowMs = Date.now()) {
  const rawList = Array.isArray(apiPayload?.config?.benefits) ? apiPayload.config.benefits : [];
  const byCode = new Map();

  for (const item of rawList) {
    const code = String(item?.code || '').trim().toUpperCase();
    const expiresAt = item?.expiresAt ? String(item.expiresAt).trim() : null;
    if (!code || !expiresAt) continue;

    const rewards = String(item?.label || '').trim();
    const publishedAt = toPublishedIso(item?.date, item?.updatedAt);

    byCode.set(code, {
      code,
      ...(rewards ? { rewards } : {}),
      ...(publishedAt ? { publishedAt } : {}),
      expiresAt,
    });
  }

  const all = Array.from(byCode.values());

  const timedActive = all
    .filter((item) => (Date.parse(item.expiresAt) || 0) >= nowMs)
    .sort((a, b) => (Date.parse(a.expiresAt) || 0) - (Date.parse(b.expiresAt) || 0));

  const expired = all
    .filter((item) => (Date.parse(item.expiresAt) || 0) < nowMs)
    .sort((a, b) => (Date.parse(b.expiresAt) || 0) - (Date.parse(a.expiresAt) || 0))
    .slice(0, maxExpired);

  return [...timedActive, ...expired];
}
