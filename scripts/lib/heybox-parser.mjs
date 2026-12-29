/**
 * Deterministic parser for Mahjong Soul redeem code posts from Heybox author Ew1Tel.
 */

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toIsoPlus8(year, month, day, hour = 23, minute = 59, second = 59) {
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}+08:00`;
}

function formatUnixToIsoPlus8(unixSeconds) {
  const num = Number(unixSeconds);
  if (!Number.isFinite(num) || num <= 0) return new Date().toISOString();
  const ms = num > 1e12 ? num : num * 1000;
  // Convert to UTC+8 components
  const shifted = new Date(ms + 8 * 3600 * 1000);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(
    shifted.getUTCDate(),
  )}T${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}:${pad2(
    shifted.getUTCSeconds(),
  )}+08:00`;
}

export function cleanEventTitle(rawTitle) {
  return String(rawTitle || '')
    .replace(/^雀魂麻将\s*/, '')
    .replace(/^雀魂\s*/, '')
    .replace(/[【】\[\]]/g, ' ')
    .replace(/(?:礼品码|礼包码|兑换码|礼品)?(?:来咯|来了)[~～!！]*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPlausibleCode(token) {
  if (!token || token.length < 6 || token.length > 16) return false;
  if (!/^[A-Z0-9]+$/.test(token)) return false;
  // Require both letters and digits to avoid matching plain years or English words
  return /[A-Z]/.test(token) && /[0-9]/.test(token);
}

export function extractCodeString(text) {
  const src = String(text || '');

  // Priority 1: Explicitly labeled "兑换码" / "礼品码" / "礼包码" followed by token
  const explicitMatches = src.matchAll(/(?:兑换码|礼品码|礼包码)[\s:：#]*([A-Z0-9]{6,16})/g);
  for (const m of explicitMatches) {
    if (isPlausibleCode(m[1])) return m[1];
  }

  // Priority 2: Token immediately preceding "礼品码有效时间"
  const beforeExpiry = src.match(/([A-Z0-9]{6,16})\s*(?:礼品码|礼包码|兑换码)?有效时间/);
  if (beforeExpiry && isPlausibleCode(beforeExpiry[1])) {
    return beforeExpiry[1];
  }

  return null;
}

export function extractExpiryIso(text, publishedIso) {
  const src = String(text || '');

  // Match explicit YYYY.MM.DD HH:MM (or YYYY-MM-DD / YYYY/MM/DD)
  const fullDate = src.match(
    /有效(?:时间|期)?(?:至|到)?\s*(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:\s*(\d{1,2})[:：](\d{2}))?/,
  );
  if (fullDate) {
    const year = Number(fullDate[1]);
    const month = Number(fullDate[2]);
    const day = Number(fullDate[3]);
    const hour = fullDate[4] ? Number(fullDate[4]) : 23;
    const minute = fullDate[5] ? Number(fullDate[5]) : 59;
    return toIsoPlus8(year, month, day, hour, minute, 59);
  }

  // Fallback: "第二天23:59" / "次日23:59" relative to publishedIso
  if (/(?:第二天|次日)\s*23[:：]59/.test(src) && publishedIso) {
    const pubMs = Date.parse(publishedIso);
    if (!Number.isNaN(pubMs)) {
      const nextDay = new Date(pubMs + (24 + 8) * 3600 * 1000);
      return toIsoPlus8(
        nextDay.getUTCFullYear(),
        nextDay.getUTCMonth() + 1,
        nextDay.getUTCDate(),
        23,
        59,
        59,
      );
    }
  }

  return null;
}

export function extractRewardsSummary(text) {
  const src = String(text || '');
  const match = src.match(/礼物内容省流[:：]?\s*([^\n\r]+)/);
  if (!match) return '';

  const raw = match[1]
    .replace(/\s+/g, ' ')
    .replace(/[。！!~～]+$/, '')
    .trim();

  // Format dense snippet like "1 好感券1 不分紫礼物1 宝玉" -> "1 好感券、1 不分紫礼物、1 宝玉"
  const formatted = raw.replace(/(?<=[\u4e00-\u9fa5])(?=\d+\s*[\u4e00-\u9fa5])/g, '、');
  return formatted.length > 60 ? `${formatted.slice(0, 58)}...` : formatted;
}

export function extractMajsoulCodeFromPost(post) {
  const title = String(post?.title || '').trim();
  const body = String(post?.text || '').trim();
  const combined = `${title}\n${body}`;

  // Must mention a redeem-code keyword to prevent false positives on costume/event news
  if (!/(?:礼品码|兑换码|礼包码)/.test(combined)) {
    return null;
  }

  const code = extractCodeString(combined);
  if (!code) return null;

  const publishedAt = post?.publishedAt
    ? String(post.publishedAt)
    : post?.createdAt
      ? formatUnixToIsoPlus8(post.createdAt)
      : new Date().toISOString();

  const expiresAt = extractExpiryIso(combined, publishedAt);
  if (!expiresAt) return null;

  const rewards = extractRewardsSummary(body);
  const cleanedTitle = cleanEventTitle(title) || '雀魂活动礼包码';

  return {
    code,
    title: cleanedTitle,
    ...(rewards ? { rewards } : {}),
    publishedAt,
    expiresAt,
    ...(post?.postId ? { postId: String(post.postId) } : {}),
  };
}

function collectTextRecursive(node, parts = []) {
  if (!node) return parts;
  if (typeof node === 'string') {
    parts.push(node);
    return parts;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectTextRecursive(item, parts);
    return parts;
  }
  if (typeof node === 'object') {
    if (typeof node.text === 'string') parts.push(node.text);
    if (typeof node.description === 'string') parts.push(node.description);
    if (typeof node.content === 'string') parts.push(node.content);
    if (Array.isArray(node.text)) collectTextRecursive(node.text, parts);
  }
  return parts;
}

export function parseHeyboxFeedPayload(apiJson) {
  const candidates =
    apiJson?.result?.moments ||
    apiJson?.result?.links ||
    apiJson?.result?.list ||
    apiJson?.result?.items ||
    [];

  if (!Array.isArray(candidates)) return [];

  const posts = [];
  for (const item of candidates) {
    const link = item?.link || item?.moment || item;
    if (!link || typeof link !== 'object') continue;

    const postId = link.linkid || link.link_id || link.id || item?.id || '';
    const title = String(link.title || '').trim();
    const textParts = collectTextRecursive([
      link.description,
      link.summary,
      link.text,
      link.content,
    ]);
    const text = textParts.join('\n').trim();
    const createdAt = link.create_at || link.modify_at || item?.create_at || null;

    if (title || text) {
      posts.push({ postId: String(postId), title, text, createdAt });
    }
  }

  return posts;
}

export function mergeMajsoulCodes(existingCodes, incomingCodes, maxExpired = 1, nowMs = Date.now()) {
  const byCode = new Map();

  for (const entry of existingCodes ?? []) {
    if (!entry?.code) continue;
    byCode.set(entry.code.toUpperCase(), { ...entry, code: entry.code.toUpperCase() });
  }

  for (const entry of incomingCodes ?? []) {
    if (!entry?.code) continue;
    const key = entry.code.toUpperCase();
    const prev = byCode.get(key);
    if (!prev) {
      byCode.set(key, { ...entry, code: key });
    } else {
      // Keep richer rewards description if existing entry already has full post detail
      const bestRewards =
        (entry.rewards?.length || 0) >= (prev.rewards?.length || 0)
          ? entry.rewards || prev.rewards
          : prev.rewards;
      byCode.set(key, {
        ...prev,
        ...entry,
        code: key,
        ...(bestRewards ? { rewards: bestRewards } : {}),
      });
    }
  }

  const sorted = Array.from(byCode.values()).sort((a, b) => {
    const expDiff = (Date.parse(b.expiresAt) || 0) - (Date.parse(a.expiresAt) || 0);
    if (expDiff !== 0) return expDiff;
    return (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);
  });

  const active = sorted.filter((item) => (Date.parse(item.expiresAt) || 0) >= nowMs);
  const expired = sorted
    .filter((item) => (Date.parse(item.expiresAt) || 0) < nowMs)
    .slice(0, maxExpired);

  return [...active, ...expired];
}
