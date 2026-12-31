import { isPlayableKana, katakanaToHiragana } from './kana.ts';

/**
 * Lightweight Romaji -> Hiragana live converter so PC users can play smoothly
 * without installing a system Japanese IME.
 */

const ROMAJI_TABLE: Readonly<Record<string, string>> = {
  // Vowels & prolonged sound
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
  '-': 'ー',

  // Basic rows
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',

  sa: 'さ',
  si: 'し',
  shi: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  za: 'ざ',
  zi: 'じ',
  ji: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',

  ta: 'た',
  ti: 'ち',
  chi: 'ち',
  tu: 'つ',
  tsu: 'つ',
  te: 'て',
  to: 'と',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',

  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',

  ha: 'は',
  hi: 'ひ',
  hu: 'ふ',
  fu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',

  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',

  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',

  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',

  wa: 'わ',
  wo: 'を',
  nn: 'ん',
  "n'": 'ん',

  // Small kana
  xa: 'ぁ',
  la: 'ぁ',
  xi: 'ぃ',
  li: 'ぃ',
  xu: 'ぅ',
  lu: 'ぅ',
  xe: 'ぇ',
  le: 'ぇ',
  xo: 'ぉ',
  lo: 'ぉ',
  xya: 'ゃ',
  lya: 'ゃ',
  xyu: 'ゅ',
  lyu: 'ゅ',
  xyo: 'ょ',
  lyo: 'ょ',
  xtu: 'っ',
  ltu: 'っ',
  xtsu: 'っ',
  ltsu: 'っ',

  // Yōon & common loanword combinations (2 kana output)
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  gya: 'ぎゃ',
  gyu: 'ぎゅ',
  gyo: 'ぎょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  sya: 'しゃ',
  syu: 'しゅ',
  syo: 'しょ',
  ja: 'じゃ',
  ju: 'じゅ',
  jo: 'じょ',
  jya: 'じゃ',
  jyu: 'じゅ',
  jyo: 'じょ',
  zya: 'じゃ',
  zyu: 'じゅ',
  zyo: 'じょ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  tya: 'ちゃ',
  tyu: 'ちゅ',
  tyo: 'ちょ',
  cya: 'ちゃ',
  cyu: 'ちゅ',
  cyo: 'ちょ',
  dya: 'ぢゃ',
  dyu: 'ぢゅ',
  dyo: 'ぢょ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  bya: 'びゃ',
  byu: 'びゅ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyu: 'ぴゅ',
  pyo: 'ぴょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  fa: 'ふぁ',
  fi: 'ふぃ',
  fe: 'ふぇ',
  fo: 'ふぉ',
  ti_: 'てぃ',
  thi: 'てぃ',
  dhi: 'でぃ',
  wi: 'うぃ',
  we: 'うぇ',
  che: 'ちぇ',
  she: 'しぇ',
  je: 'じぇ',
};

const VALID_PREFIXES = new Set<string>();
for (const key of Object.keys(ROMAJI_TABLE)) {
  if (key.includes('_')) continue;
  for (let len = 1; len < key.length; len += 1) {
    VALID_PREFIXES.add(key.slice(0, len));
  }
}

const DOUBLE_CONSONANTS = new Set([
  'b',
  'c',
  'd',
  'f',
  'g',
  'h',
  'j',
  'k',
  'm',
  'p',
  'r',
  's',
  't',
  'w',
  'z',
]);

export interface RomajiStepResult {
  emitted: string;
  buffer: string;
}

export function feedRomajiKey(currentBuffer: string, rawKey: string): RomajiStepResult {
  const key = rawKey.toLowerCase();
  if (!/^[a-z'-]$/.test(key)) {
    return { emitted: '', buffer: currentBuffer };
  }

  let buf = currentBuffer + key;
  let emitted = '';

  // Handle 'n' followed by non-vowel / non-y / non-n / non-apostrophe -> emit 'ん'
  if (
    buf.length === 2 &&
    buf[0] === 'n' &&
    !'aiueoyn\''.includes(buf[1])
  ) {
    emitted += 'ん';
    buf = buf[1];
  }

  // Handle double consonant for sokuon 'っ' (e.g., kk -> っ + k, tt -> っ + t)
  if (buf.length === 2 && buf[0] === buf[1] && DOUBLE_CONSONANTS.has(buf[0])) {
    emitted += 'っ';
    buf = buf[1];
  }

  // Exact match in Romaji table
  if (Object.prototype.hasOwnProperty.call(ROMAJI_TABLE, buf) && !buf.includes('_')) {
    emitted += ROMAJI_TABLE[buf];
    return { emitted, buffer: '' };
  }

  // Still a valid prefix -> keep buffering
  if (VALID_PREFIXES.has(buf)) {
    return { emitted, buffer: buf };
  }

  // Invalid sequence: discard stale prefix and try the latest key alone
  if (Object.prototype.hasOwnProperty.call(ROMAJI_TABLE, key)) {
    emitted += ROMAJI_TABLE[key];
    return { emitted, buffer: '' };
  }
  if (VALID_PREFIXES.has(key)) {
    return { emitted, buffer: key };
  }

  return { emitted, buffer: '' };
}

export interface ParsedDirectInput {
  kana: string[];
  romajiTail: string;
}

/**
 * Parse free-form text from a native mobile/desktop IME input box (Hiragana,
 * Katakana, Romaji, or mixed) into at most `maxLength` playable kana plus any
 * pending incomplete Romaji suffix.
 */
export function parseDirectInputToKana(
  rawText: string,
  maxLength = 4,
): ParsedDirectInput {
  const normalized = katakanaToHiragana(rawText);
  const kana: string[] = [];
  let romajiBuf = '';

  for (const ch of Array.from(normalized)) {
    if (kana.length >= maxLength) break;

    if (isPlayableKana(ch)) {
      if (romajiBuf === 'n') {
        kana.push('ん');
        romajiBuf = '';
        if (kana.length >= maxLength) break;
      } else {
        romajiBuf = '';
      }
      kana.push(ch);
      continue;
    }

    if (/^[a-zA-Z'-]$/.test(ch)) {
      const step = feedRomajiKey(romajiBuf, ch);
      if (step.emitted) {
        for (const emittedChar of Array.from(step.emitted)) {
          if (kana.length >= maxLength) break;
          if (isPlayableKana(emittedChar)) {
            kana.push(emittedChar);
          }
        }
      }
      romajiBuf = kana.length >= maxLength ? '' : step.buffer;
    }
  }

  return { kana, romajiTail: kana.length >= maxLength ? '' : romajiBuf };
}
