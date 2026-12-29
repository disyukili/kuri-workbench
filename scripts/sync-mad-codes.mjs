import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMadWelfareBenefits } from './lib/mad-welfare-parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT_DIR, 'public', 'data', 'mad', 'codes.json');

const GAME_DOMAIN = process.env.GAMEKEE_GAME_DOMAIN || 'mad';
const DEFAULT_GAME_KEY = 'gamekee-50605';
const WELFARE_URL = `https://www.gamekee.com/${GAME_DOMAIN}/tools/welfare`;

const HTTP_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Referer: WELFARE_URL,
  'game-alias': GAME_DOMAIN,
  Accept: 'application/json, text/plain, */*',
};

async function readExistingData() {
  try {
    return JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function setGitHubOutput(key, value) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  await fs.appendFile(outputPath, `${key}=${value}\n`, 'utf8');
}

async function resolveGameKey() {
  try {
    const res = await fetch(`https://www.gamekee.com/api/games/${GAME_DOMAIN}/display`, {
      headers: HTTP_HEADERS,
    });
    if (!res.ok) return DEFAULT_GAME_KEY;
    const json = await res.json();
    return json?.game?.key || DEFAULT_GAME_KEY;
  } catch {
    return DEFAULT_GAME_KEY;
  }
}

async function fetchWelfarePayload(gameKey) {
  const res = await fetch(`https://www.gamekee.com/api/homepage/${gameKey}/display`, {
    headers: HTTP_HEADERS,
  });
  if (!res.ok) {
    throw new Error(`GameKee welfare API failed: HTTP ${res.status}`);
  }
  return res.json();
}

async function main() {
  const force = process.argv.includes('--force');
  const existing = await readExistingData();
  const gameKey = await resolveGameKey();
  const payload = await fetchWelfarePayload(gameKey);

  const codes = parseMadWelfareBenefits(payload, 1);
  if (codes.length === 0) {
    console.warn(
      '[sync-mad-codes] API returned 0 welfare codes. Preserving existing public/data/mad/codes.json.',
    );
    await setGitHubOutput('changed', 'false');
    return;
  }

  const unchanged = existing && JSON.stringify(existing.codes) === JSON.stringify(codes);
  if (!force && unchanged) {
    console.log(`[sync-mad-codes] Already up to date (${codes.length} entries).`);
    await setGitHubOutput('changed', 'false');
    return;
  }

  const nextPayload = {
    schemaVersion: 1,
    syncedAt: new Date().toISOString(),
    source: {
      platform: 'GameKee 极乐事件簿福利中心',
      profileUrl: WELFARE_URL,
    },
    codes,
  };

  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, `${JSON.stringify(nextPayload, null, 2)}\n`, 'utf8');

  console.log(`[sync-mad-codes] Updated codes.json (${codes.length} entries).`);
  await setGitHubOutput('changed', 'true');
}

main().catch((err) => {
  console.error('[sync-mad-codes] Failed:', err);
  process.exitCode = 1;
});
