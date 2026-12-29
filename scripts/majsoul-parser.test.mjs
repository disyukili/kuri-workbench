import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cleanEventTitle,
  extractMajsoulCodeFromPost,
  mergeMajsoulCodes,
} from './lib/heybox-parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CODES_FILE = path.resolve(__dirname, '..', 'public', 'data', 'majsoul', 'codes.json');

test('extractMajsoulCodeFromPost parses real Ew1Tel tournament code posts accurately', () => {
  const post = {
    postId: '201323535',
    title: '雀魂麻将【2026四象战-冬季赛】决赛来咯',
    text: '雀魂麻将【2026四象战-冬季赛】决赛D4X7V3Q6J礼品码有效时间至 2026.12.28 23:59后续应该还会有礼品码哦～改时间啦 是第二天23:59点后过期！！！兑换码D4X7V3Q6J礼物内容省流：1 好感券1 不分紫礼物1 宝玉',
    createdAt: 1798374178,
  };

  const extracted = extractMajsoulCodeFromPost(post);
  assert.ok(extracted);
  assert.equal(extracted.code, 'D4X7V3Q6J');
  assert.equal(extracted.title, '2026四象战-冬季赛 决赛');
  assert.equal(extracted.expiresAt, '2026-12-28T23:59:59+08:00');
  assert.equal(extracted.rewards, '1 好感券、1 不分紫礼物、1 宝玉');
  assert.equal(extracted.postId, '201323535');
});

test('extractMajsoulCodeFromPost ignores non-code costume and event announcements', () => {
  const costumePost = {
    postId: '198923721',
    title: '雀魂限定服饰—A-37 欢颂邀约ver.',
    text: '限定服饰—A-37 欢颂邀约ver. 活动更新维护后将在服饰屋限时上架购买',
    createdAt: 1796800000,
  };
  const holidayPost = {
    postId: '200905068',
    title: '雀魂平安夜祝福+预告～',
    text: '◆平安夜祝福◆今天和大家一起堆了一个超大的雪人啾！',
    createdAt: 1798100000,
  };

  assert.equal(extractMajsoulCodeFromPost(costumePost), null);
  assert.equal(extractMajsoulCodeFromPost(holidayPost), null);
});

test('cleanEventTitle trims wrapper noise cleanly', () => {
  assert.equal(
    cleanEventTitle('雀魂麻将【2026四象战-冬季赛】半决赛第二组礼品来咯'),
    '2026四象战-冬季赛 半决赛第二组',
  );
});

test('mergeMajsoulCodes keeps all active codes and at most 1 latest expired code', () => {
  const nowMs = Date.parse('2026-12-29T12:00:00+08:00');
  const existing = [
    {
      code: 'D4X7V3Q6J',
      title: '2026四象战-冬季赛 决赛',
      rewards: '1 好感券、1 不分紫礼物、1 宝玉',
      publishedAt: '2026-12-27T20:22:58+08:00',
      expiresAt: '2026-12-28T23:59:59+08:00',
    },
    {
      code: 'G2W9P4X7V',
      title: '2026四象战-冬季赛 半决赛第二组',
      rewards: '1 好感券',
      publishedAt: '2026-12-26T20:00:00+08:00',
      expiresAt: '2026-12-27T23:59:59+08:00',
    },
  ];
  const incoming = [
    {
      code: 'd4x7v3q6j',
      title: '2026四象战-冬季赛 决赛',
      rewards: '1 好感券',
      publishedAt: '2026-12-27T20:22:58+08:00',
      expiresAt: '2026-12-28T23:59:59+08:00',
    },
    {
      code: 'NEW9K2M4P',
      title: '2027元旦特别赛',
      rewards: '1 祈愿券',
      publishedAt: '2026-12-29T10:00:00+08:00',
      expiresAt: '2026-12-30T23:59:59+08:00',
    },
  ];

  const merged = mergeMajsoulCodes(existing, incoming, 1, nowMs);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].code, 'NEW9K2M4P');
  assert.equal(merged[1].code, 'D4X7V3Q6J');
  assert.equal(merged[1].rewards, '1 好感券、1 不分紫礼物、1 宝玉');
});

test('public codes.json has valid structure and keeps at most 1 expired entry', async () => {
  const data = JSON.parse(await fs.readFile(CODES_FILE, 'utf8'));
  assert.equal(data.schemaVersion, 1);
  assert.ok(Array.isArray(data.codes));
  assert.ok(data.codes.length >= 1);

  const syncedMs = Date.parse(data.syncedAt);
  let expiredCount = 0;
  const seen = new Set();
  for (const item of data.codes) {
    assert.match(item.code, /^[A-Z0-9]{6,16}$/);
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
