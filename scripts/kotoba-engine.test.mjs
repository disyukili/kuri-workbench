import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateGuess,
  buildKeyboardStatuses,
  MAX_ATTEMPTS,
  validateHardMode,
  WORD_LENGTH,
} from '../src/tools/kotoba/engine.ts';
import { isPlayableKana } from '../src/tools/kotoba/kana.ts';
import { feedRomajiKey, parseDirectInputToKana } from '../src/tools/kotoba/romaji.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('evaluateGuess handles exact, present, absent, and duplicate kana multiplicity', () => {
  // Solution: あさがお (あ, さ, が, お)
  // Guess:    あおおあ -> pos0 correct(あ), pos1 present(お), pos2 absent(お), pos3 absent(あ)
  const tiles = evaluateGuess('あおおあ', 'あさがお');
  assert.deepEqual(
    tiles.map((t) => t.status),
    ['correct', 'present', 'absent', 'absent'],
  );
});

test('evaluateGuess detects Kotobade Asobou positional hints (close / consonant / vowel)', () => {
  // Solution: だいがく (だ, い, が, く)
  // Guess:    たえかき
  // pos 0: た vs だ -> same base (close)
  // pos 1: え vs い -> same row 'a' (consonant/row match)
  // pos 2: か vs が -> same base (close)
  // pos 3: き vs く -> same row 'k' (consonant match)
  const t1 = evaluateGuess('たえかき', 'だいがく');
  assert.equal(t1[0].hint, 'close');
  assert.equal(t1[1].hint, 'consonant');
  assert.equal(t1[2].hint, 'close');
  assert.equal(t1[3].hint, 'consonant');

  // Vowel match: ま vs さ (both 'a' vowel column, different rows)
  const t2 = evaluateGuess('まてくね', 'さきほも');
  assert.equal(t2[0].hint, 'vowel');
  assert.equal(t2[1].hint, null);
  assert.equal(t2[2].hint, null);
  assert.equal(t2[3].hint, null);
});

test('evaluateGuess handles prolonged sound mark ー cleanly', () => {
  const tiles = evaluateGuess('こーひー', 'こーひー');
  assert.deepEqual(
    tiles.map((t) => t.status),
    ['correct', 'correct', 'correct', 'correct'],
  );

  // ー should not falsely report consonant/vowel hints against regular kana
  const mixed = evaluateGuess('あーいう', 'かきくけ');
  assert.equal(mixed[1].hint, null);
});

test('feedRomajiKey converts standard romaji, sokuon, nasal n, and prolonged sound', () => {
  const typeWord = (seq) => {
    let out = '';
    let buf = '';
    for (const ch of seq) {
      const res = feedRomajiKey(buf, ch);
      out += res.emitted;
      buf = res.buffer;
    }
    return { out, buf };
  };

  assert.deepEqual(typeWord('asagao'), { out: 'あさがお', buf: '' });
  assert.deepEqual(typeWord('ko-hi-'), { out: 'こーひー', buf: '' });
  assert.deepEqual(typeWord('gakkou'), { out: 'がっこう', buf: '' });
  assert.deepEqual(typeWord('kantan'), { out: 'かんた', buf: 'n' });
  assert.deepEqual(typeWord('kantann'), { out: 'かんたん', buf: '' });
  assert.deepEqual(typeWord('shashinn'), { out: 'しゃしん', buf: '' });
});

test('parseDirectInputToKana supports Hiragana, Katakana, Romaji, and mixed IME input', () => {
  assert.deepEqual(parseDirectInputToKana('あさがお'), {
    kana: ['あ', 'さ', 'が', 'お'],
    romajiTail: '',
  });
  assert.deepEqual(parseDirectInputToKana('コーヒー'), {
    kana: ['こ', 'ー', 'ひ', 'ー'],
    romajiTail: '',
  });
  assert.deepEqual(parseDirectInputToKana('ko-hi-'), {
    kana: ['こ', 'ー', 'ひ', 'ー'],
    romajiTail: '',
  });
  assert.deepEqual(parseDirectInputToKana('がっこう余分'), {
    kana: ['が', 'っ', 'こ', 'う'],
    romajiTail: '',
  });
  assert.deepEqual(parseDirectInputToKana('kantan'), {
    kana: ['か', 'ん', 'た'],
    romajiTail: 'n',
  });
});

test('buildKeyboardStatuses retains highest priority status per kana', () => {
  const r1 = evaluateGuess('あいうえ', 'あさがお');
  const r2 = evaluateGuess('あさがお', 'あさがお');
  const kb = buildKeyboardStatuses([r1, r2]);
  assert.equal(kb['あ'], 'correct');
  assert.equal(kb['い'], 'absent');
  assert.equal(kb['さ'], 'correct');
});

test('validateHardMode enforces all 7 hint constraints (green, yellow, absent, ◎, ↕, ↔, ○)', () => {
  assert.equal(MAX_ATTEMPTS, 10);

  // 🟩 + 🟨 same-slot ban + ⬜ absent ban
  // Solution: あさがお; Guess 1: あおいう -> pos0 🟩あ, pos1 🟨お(↔?), pos2 ⬜い, pos3 ⬜う
  const r1 = evaluateGuess('あおいう', 'あさがお');
  assert.match(validateHardMode('かおいう', [r1]) ?? '', /第 1 位必须使用「あ」/);
  assert.match(validateHardMode('あおがお', [r1]) ?? '', /第 2 位不能再使用「お」/);
  assert.match(validateHardMode('あさいお', [r1]) ?? '', /「い」已被排除/);
  assert.equal(validateHardMode('あさがお', [r1]), null);

  // ◎ close variant at slot + ↕ consonant row + ↔ vowel col
  // Solution: だいがく; Guess 1: たあきも
  // pos0: た vs だ -> ◎ (close)
  // pos1: あ vs い -> ↕ (consonant row 'a')
  // pos2: き vs が -> ↕ (consonant row 'k')
  // pos3: も vs く -> null
  const r2 = evaluateGuess('たあきも', 'だいがく');
  assert.equal(r2[0].hint, 'close');
  assert.equal(r2[1].hint, 'consonant');
  assert.equal(r2[2].hint, 'consonant');
  assert.match(validateHardMode('さいがく', [r2]) ?? '', /第 1 位必须是「た」的清浊/);
  assert.match(validateHardMode('だかがく', [r2]) ?? '', /第 2 位必须与「あ」同行/);
  assert.equal(validateHardMode('だいがく', [r2]), null);

  // ↔ vowel match: Solution さきほも; Guess 1: まてくね -> pos0 ↔ ('a' vowel)
  const r3 = evaluateGuess('まてくね', 'さきほも');
  assert.equal(r3[0].hint, 'vowel');
  assert.match(validateHardMode('ききほも', [r3]) ?? '', /第 1 位必须与「ま」同段/);
  assert.match(validateHardMode('みきほも', [r3]) ?? '', /第 1 位必须与「ま」同段/);
  assert.equal(validateHardMode('さきほも', [r3]), null);

  // ○ close variant elsewhere: Solution がっこう; Guess 1: いしかん -> pos2 か is absent + closeElsewhere (が at pos0)
  const r4 = evaluateGuess('いしかん', 'がっこう');
  assert.equal(r4[2].closeElsewhere, true);
  assert.match(validateHardMode('てっこう', [r4]) ?? '', /必须包含「か」的清浊/);
  assert.equal(validateHardMode('がっこう', [r4]), null);

  // Duplicate yellow multiplicity: Solution いいわけ; Guess 1: けわいい -> two yellow い
  const r5 = evaluateGuess('けわいい', 'いいわけ');
  assert.match(validateHardMode('いけわあ', [r5]) ?? '', /至少需要包含 2 个「い」/);
  assert.equal(validateHardMode('いいわけ', [r5]), null);
});

test('validateHardMode enforces negative hints (absent ◎ / ↕ / ↔ / ○) with exact consistency', () => {
  // Real screenshot scenario: Solution しらたき; Guess りもこん -> slot0 り(↔), slot1 も(none), slot2 こ(none), slot3 ん(none)
  // Trying ひらがな puts が (k-row) at slot 2 even though こ had no ↕ -> must be rejected!
  const row = evaluateGuess('りもこん', 'しらたき');
  assert.equal(row[0].hint, 'vowel');
  assert.equal(row[2].hint, null);
  assert.equal(row[2].closeElsewhere, false);
  assert.match(validateHardMode('ひらがな', [row]) ?? '', /第 3 位不能与「こ」同行（未出现 ↕）/);

  // Negative ↔: slot 2 こ (o-col) had no ↔, so ろ (o-col) at slot 2 must be rejected
  assert.match(validateHardMode('ひらろな', [row]) ?? '', /第 3 位不能与「こ」同段（未出现 ↔）/);

  // Negative ◎: slot 2 こ had no ◎, so ご at slot 2 must be rejected
  assert.match(validateHardMode('ひらごな', [row]) ?? '', /第 3 位不能是「こ」的清浊 \/ 大小变体（未出现 ◎）/);

  // Negative ○: こ had no ○ (absent & closeElsewhere=false), so ご at slot 3 (previous ん has no vowel/row conflict) must be rejected
  assert.match(validateHardMode('ひらたご', [row]) ?? '', /「こ」的清浊 \/ 大小变体已被排除（未出现 ○）/);

  // Valid logical candidates (including ー at no-hint slot 2) must be accepted
  assert.equal(validateHardMode('しらたき', [row]), null);
  assert.equal(validateHardMode('ひらーな', [row]), null);

  // Subtle green-consumed variant case: Solution ごらたき, Guess ごもこん -> slot0 ご is green, slot2 こ has closeElsewhere=false
  // Keeping ご at slot0 must still be allowed; adding an extra ご at slot3 must be rejected
  const rowGreen = evaluateGuess('ごもこん', 'ごらたき');
  assert.equal(rowGreen[0].status, 'correct');
  assert.equal(rowGreen[2].closeElsewhere, false);
  assert.equal(validateHardMode('ごらたき', [rowGreen]), null);
  assert.match(validateHardMode('ごらたご', [rowGreen]) ?? '', /「こ」的清浊 \/ 大小变体已被排除（未出现 ○）/);
});

test('validateHardMode invariant: true solution NEVER fails validation and accepted guesses match exact consistency across 1000 random games', () => {
  const sampleWords = [
    'あさがお',
    'だいがく',
    'こーひー',
    'がっこう',
    'いいわけ',
    'としあけ',
    'まいあさ',
    'しぐなる',
    'こうつう',
    'きゃっち',
    'けーきや',
    'あっぱー',
    'ぴんぽん',
    'しんかん',
    'つづける',
  ];

  // Deterministic PRNG for reproducible fuzz test
  let seed = 20261231;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let trial = 0; trial < 1000; trial += 1) {
    const solution = sampleWords[Math.floor(nextRand() * sampleWords.length)];
    const history = [];
    const rounds = 1 + Math.floor(nextRand() * 5);
    for (let r = 0; r < rounds; r += 1) {
      const guess = sampleWords[Math.floor(nextRand() * sampleWords.length)];
      history.push(evaluateGuess(guess, solution));
    }
    const err = validateHardMode(solution, history);
    assert.equal(err, null, `True solution ${solution} failed hard-mode check: ${err}`);

    // Any candidate accepted by validateHardMode must reproduce exact feedback for every prior row
    for (const candidate of sampleWords) {
      if (validateHardMode(candidate, history) === null) {
        for (const obsRow of history) {
          const prevWord = obsRow.map((t) => t.char).join('');
          assert.deepEqual(evaluateGuess(prevWord, candidate), obsRow);
        }
      }
    }
  }
});

test('dictionary.json satisfies curated answer-pool, homophone priority, and valid-guess invariants', () => {
  const dictPath = path.resolve(__dirname, '../public/data/kotoba/dictionary.json');
  const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

  assert.equal(dict.answers.length, dict.answerCount);
  assert.ok(dict.answers.length >= 2500 && dict.answers.length <= 3500, `Unexpected answer count: ${dict.answers.length}`);
  assert.equal(dict.extraValid.length % WORD_LENGTH, 0);

  const answerMap = new Map();
  for (const [reading, display, gloss] of dict.answers) {
    const chars = Array.from(reading);
    assert.equal(chars.length, WORD_LENGTH, `Invalid length for ${reading}`);
    assert.ok(chars.every(isPlayableKana), `Unplayable kana in ${reading}`);
    assert.ok(display && gloss, `Missing display/gloss for ${reading}`);
    assert.equal(answerMap.has(reading), false, `Duplicate answer reading: ${reading}`);
    answerMap.set(reading, { display, gloss });
  }

  const validSet = new Set(answerMap.keys());
  for (let i = 0; i < dict.extraValid.length; i += WORD_LENGTH) {
    validSet.add(dict.extraValid.slice(i, i + WORD_LENGTH));
  }
  assert.equal(validSet.size, dict.totalValidCount);
  assert.ok(validSet.size >= 38000);

  // Homophone priority check: せんせい must show 先生 (not 先制)
  assert.equal(answerMap.get('せんせい')?.display, '先生');
  assert.equal(answerMap.get('しょうち')?.display, '承知');

  // Everyday core & loanwords present in answer pool
  for (const commonWord of ['がっこう', 'ともだち', 'らーめん', 'からおけ', 'すーぱー', 'こんびに', 'ぱそこん', 'あいさつ', 'ゆっくり', 'びっくり']) {
    assert.ok(answerMap.has(commonWord), `Expected everyday word in answers: ${commonWord}`);
  }

  // Obscure newspaper words & place names removed from answer pool, kept in valid guesses
  for (const excluded of ['しょうし', 'ちゃくし', 'りしょく', 'そういん', 'ながさき', 'ひろしま', 'あめりか', 'ふらんす']) {
    assert.equal(answerMap.has(excluded), false, `Should not be in answers: ${excluded}`);
    assert.equal(validSet.has(excluded), true, `Should remain a valid guess: ${excluded}`);
  }
});
