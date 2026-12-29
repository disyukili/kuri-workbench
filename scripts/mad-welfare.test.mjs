import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMadWelfareBenefits } from './lib/mad-welfare-parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODES_FILE = path.resolve(__dirname, '..', 'public', 'data', 'mad', 'codes.json');

test('parseMadWelfareBenefits excludes permanent codes and keeps timed active + latest 1 expired', () => {
  const nowMs = Date.parse('2026-12-29T12:00:00+08:00');
  const samplePayload = {
    config: {
      benefits: [
        {
          code: '1225WITHMAD',
          label: '能量维他命 ×200、礼物自选箱 ×3',
          date: '2026-12-24',
          expiresAt: '2026-12-27T15:00:00.000Z',
        },
        {
          code: 'GRANDDECEMBER',
          label: '信用点x500000、礼物自选箱x10、普通召唤券x10',
          date: '2026-12-03',
          expiresAt: '2026-12-31T14:59:00.000Z',
        },
        {
          code: 'MADSTEAM50K',
          label: '普通召唤票 x10',
          date: '2026-11-21',
          expiresAt: '2026-12-20T14:59:00.000Z',
        },
        {
          code: 'WELCOMEMAD',
          label: '普池10抽',
          date: '2026-11-21',
          expiresAt: null,
        },
      ],
    },
  };

  const parsed = parseMadWelfareBenefits(samplePayload, 1, nowMs);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].code, 'GRANDDECEMBER');
  assert.equal(parsed[1].code, '1225WITHMAD');
  assert.ok(!parsed.some((c) => c.code === 'WELCOMEMAD'));
});

test('public mad codes.json has valid timed entries and at most 1 expired entry', async () => {
  const data = JSON.parse(await fs.readFile(CODES_FILE, 'utf8'));
  assert.equal(data.schemaVersion, 1);
  assert.ok(Array.isArray(data.codes));
  assert.ok(data.codes.length >= 1);

  const syncedMs = Date.parse(data.syncedAt);
  let expiredCount = 0;
  const seen = new Set();

  for (const item of data.codes) {
    assert.ok(item.code && typeof item.code === 'string');
    assert.ok(item.expiresAt, 'Permanent codes without expiresAt should be excluded');
    assert.ok(!seen.has(item.code));
    seen.add(item.code);

    const expMs = Date.parse(item.expiresAt);
    assert.ok(!Number.isNaN(expMs));
    if (!Number.isNaN(syncedMs) && expMs < syncedMs) {
      expiredCount += 1;
    }
  }
  assert.ok(expiredCount <= 1);
});
