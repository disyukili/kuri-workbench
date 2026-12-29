import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractMajsoulCodeFromPost,
  mergeMajsoulCodes,
  parseHeyboxFeedPayload,
} from './lib/heybox-parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT_DIR, 'public', 'data', 'majsoul', 'codes.json');

const PROFILE_URL =
  process.env.HEYBOX_PROFILE_URL ||
  'https://www.xiaoheihe.cn/app/user/profile/6e8c6905b58d?user_id=6e8c6905b58d&h_src=heyboxapp';

async function readExistingData() {
  try {
    return JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
  } catch {
    return {
      schemaVersion: 1,
      syncedAt: new Date().toISOString(),
      source: {
        author: 'Ew1Tel',
        platform: '小黑盒',
        profileUrl: PROFILE_URL,
      },
      codes: [],
    };
  }
}

async function setGitHubOutput(key, value) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  await fs.appendFile(outputPath, `${key}=${value}\n`, 'utf8');
}

async function fetchProfilePostsWithPlaywright() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    throw new Error(
      'Playwright is required to run sync-majsoul-codes.mjs. Install via: npm install --no-save playwright && npx playwright install chromium',
    );
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const apiPayloads = [];

  try {
    const context = await browser.newContext({
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    });
    const page = await context.newPage();

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/bbs/app/profile/events') && response.status() === 200) {
        try {
          const json = await response.json();
          apiPayloads.push(json);
        } catch {
          // Ignore non-JSON responses
        }
      }
    });

    await page.goto(PROFILE_URL, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(2500);

    // Primary extraction: parsed from Heybox's own profile events JSON payload
    const posts = apiPayloads.flatMap(parseHeyboxFeedPayload);
    if (posts.length > 0) {
      return posts;
    }

    // Fallback extraction: read rendered dynamic cards directly from DOM
    const domPosts = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a[href*="/app/bbs/link/"]'));
      const seen = new Set();
      const results = [];

      for (const a of anchors) {
        const href = a.getAttribute('href') || '';
        const idMatch = href.match(/\/app\/bbs\/link\/(\d+)/);
        const postId = idMatch ? idMatch[1] : '';
        if (!postId || seen.has(postId)) continue;
        seen.add(postId);

        const card = a.closest('article, li, [class*="item"], [class*="card"]') || a;
        const text = (card.textContent || '').trim();
        const heading = card.querySelector('h1, h2, h3, [class*="title"]');
        const title = (heading?.textContent || '').trim();
        if (text) {
          results.push({ postId, title, text, createdAt: null });
        }
      }
      return results;
    });

    return domPosts;
  } finally {
    await browser.close();
  }
}

async function main() {
  const existing = await readExistingData();
  const posts = await fetchProfilePostsWithPlaywright();

  if (posts.length === 0) {
    console.warn(
      '[sync-majsoul] No posts retrieved from Heybox profile (possible temporary block or layout change). Preserving existing codes.json.',
    );
    await setGitHubOutput('changed', 'false');
    return;
  }

  const extracted = posts.map(extractMajsoulCodeFromPost).filter(Boolean);
  console.log(
    `[sync-majsoul] Scanned ${posts.length} posts; extracted ${extracted.length} redeem code entries.`,
  );

  const mergedCodes = mergeMajsoulCodes(existing.codes, extracted);
  const codesChanged = JSON.stringify(existing.codes) !== JSON.stringify(mergedCodes);

  if (!codesChanged) {
    console.log('[sync-majsoul] No new or updated redeem codes found.');
    await setGitHubOutput('changed', 'false');
    return;
  }

  const nextPayload = {
    schemaVersion: 1,
    syncedAt: new Date().toISOString(),
    source: {
      author: existing.source?.author || 'Ew1Tel',
      platform: existing.source?.platform || '小黑盒',
      profileUrl: PROFILE_URL,
    },
    codes: mergedCodes,
  };

  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, `${JSON.stringify(nextPayload, null, 2)}\n`, 'utf8');

  console.log(
    `[sync-majsoul] Updated codes.json (${mergedCodes.length} total entries, latest: ${mergedCodes[0]?.code ?? 'none'}).`,
  );
  await setGitHubOutput('changed', 'true');
}

main().catch((err) => {
  console.error('[sync-majsoul] Failed:', err);
  process.exitCode = 1;
});
