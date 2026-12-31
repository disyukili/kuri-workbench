export type KanaRow =
  | 'a'
  | 'k'
  | 's'
  | 't'
  | 'n'
  | 'h'
  | 'm'
  | 'y'
  | 'r'
  | 'w'
  | 'N'
  | 'long';

export type KanaCol = 'a' | 'i' | 'u' | 'e' | 'o' | null;

export interface KanaMeta {
  char: string;
  base: string;
  row: KanaRow;
  col: KanaCol;
}

const RAW_META: Array<[string, string, KanaRow, KanaCol]> = [
  // あ行
  ['あ', 'あ', 'a', 'a'],
  ['い', 'い', 'a', 'i'],
  ['う', 'う', 'a', 'u'],
  ['え', 'え', 'a', 'e'],
  ['お', 'お', 'a', 'o'],
  ['ぁ', 'あ', 'a', 'a'],
  ['ぃ', 'い', 'a', 'i'],
  ['ぅ', 'う', 'a', 'u'],
  ['ぇ', 'え', 'a', 'e'],
  ['ぉ', 'お', 'a', 'o'],
  // か行
  ['か', 'か', 'k', 'a'],
  ['き', 'き', 'k', 'i'],
  ['く', 'く', 'k', 'u'],
  ['け', 'け', 'k', 'e'],
  ['こ', 'こ', 'k', 'o'],
  ['が', 'か', 'k', 'a'],
  ['ぎ', 'き', 'k', 'i'],
  ['ぐ', 'く', 'k', 'u'],
  ['げ', 'け', 'k', 'e'],
  ['ご', 'こ', 'k', 'o'],
  // さ行
  ['さ', 'さ', 's', 'a'],
  ['し', 'し', 's', 'i'],
  ['す', 'す', 's', 'u'],
  ['せ', 'せ', 's', 'e'],
  ['そ', 'そ', 's', 'o'],
  ['ざ', 'さ', 's', 'a'],
  ['じ', 'し', 's', 'i'],
  ['ず', 'す', 's', 'u'],
  ['ぜ', 'せ', 's', 'e'],
  ['ぞ', 'そ', 's', 'o'],
  // た行
  ['た', 'た', 't', 'a'],
  ['ち', 'ち', 't', 'i'],
  ['つ', 'つ', 't', 'u'],
  ['て', 'て', 't', 'e'],
  ['と', 'と', 't', 'o'],
  ['だ', 'た', 't', 'a'],
  ['ぢ', 'ち', 't', 'i'],
  ['づ', 'つ', 't', 'u'],
  ['で', 'て', 't', 'e'],
  ['ど', 'と', 't', 'o'],
  ['っ', 'つ', 't', 'u'],
  // な行
  ['な', 'な', 'n', 'a'],
  ['に', 'に', 'n', 'i'],
  ['ぬ', 'ぬ', 'n', 'u'],
  ['ね', 'ね', 'n', 'e'],
  ['の', 'の', 'n', 'o'],
  // は行
  ['は', 'は', 'h', 'a'],
  ['ひ', 'ひ', 'h', 'i'],
  ['ふ', 'ふ', 'h', 'u'],
  ['へ', 'へ', 'h', 'e'],
  ['ほ', 'ほ', 'h', 'o'],
  ['ば', 'は', 'h', 'a'],
  ['び', 'ひ', 'h', 'i'],
  ['ぶ', 'ふ', 'h', 'u'],
  ['べ', 'へ', 'h', 'e'],
  ['ぼ', 'ほ', 'h', 'o'],
  ['ぱ', 'は', 'h', 'a'],
  ['ぴ', 'ひ', 'h', 'i'],
  ['ぷ', 'ふ', 'h', 'u'],
  ['ぺ', 'へ', 'h', 'e'],
  ['ぽ', 'ほ', 'h', 'o'],
  // ま行
  ['ま', 'ま', 'm', 'a'],
  ['み', 'み', 'm', 'i'],
  ['む', 'む', 'm', 'u'],
  ['め', 'め', 'm', 'e'],
  ['も', 'も', 'm', 'o'],
  // や行
  ['や', 'や', 'y', 'a'],
  ['ゆ', 'ゆ', 'y', 'u'],
  ['よ', 'よ', 'y', 'o'],
  ['ゃ', 'や', 'y', 'a'],
  ['ゅ', 'ゆ', 'y', 'u'],
  ['ょ', 'よ', 'y', 'o'],
  // ら行
  ['ら', 'ら', 'r', 'a'],
  ['り', 'り', 'r', 'i'],
  ['る', 'る', 'r', 'u'],
  ['れ', 'れ', 'r', 'e'],
  ['ろ', 'ろ', 'r', 'o'],
  // わ行・ん・長音
  ['わ', 'わ', 'w', 'a'],
  ['を', 'を', 'w', 'o'],
  ['ん', 'ん', 'N', null],
  ['ー', 'ー', 'long', null],
];

export const KANA_META_MAP: ReadonlyMap<string, KanaMeta> = new Map(
  RAW_META.map(([char, base, row, col]) => [char, { char, base, row, col }]),
);

export const PLAYABLE_KANA_SET: ReadonlySet<string> = new Set(KANA_META_MAP.keys());

export const DAKUTEN_MAP: Readonly<Record<string, string>> = {
  か: 'が',
  き: 'ぎ',
  く: 'ぐ',
  け: 'げ',
  こ: 'ご',
  さ: 'ざ',
  し: 'じ',
  す: 'ず',
  せ: 'ぜ',
  そ: 'ぞ',
  た: 'だ',
  ち: 'ぢ',
  つ: 'づ',
  て: 'で',
  と: 'ど',
  は: 'ば',
  ひ: 'び',
  ふ: 'ぶ',
  へ: 'べ',
  ほ: 'ぼ',
  ぱ: 'ば',
  ぴ: 'び',
  ぷ: 'ぶ',
  ぺ: 'べ',
  ぽ: 'ぼ',
  が: 'か',
  ぎ: 'き',
  ぐ: 'く',
  げ: 'け',
  ご: 'こ',
  ざ: 'さ',
  じ: 'し',
  ず: 'す',
  ぜ: 'せ',
  ぞ: 'そ',
  だ: 'た',
  ぢ: 'ち',
  づ: 'つ',
  で: 'て',
  ど: 'と',
  ば: 'は',
  び: 'ひ',
  ぶ: 'ふ',
  べ: 'へ',
  ぼ: 'ほ',
};

export const HANDAKUTEN_MAP: Readonly<Record<string, string>> = {
  は: 'ぱ',
  ひ: 'ぴ',
  ふ: 'ぷ',
  へ: 'ぺ',
  ほ: 'ぽ',
  ば: 'ぱ',
  び: 'ぴ',
  ぶ: 'ぷ',
  べ: 'ぺ',
  ぼ: 'ぽ',
  ぱ: 'は',
  ぴ: 'ひ',
  ぷ: 'ふ',
  ぺ: 'へ',
  ぽ: 'ほ',
};

export const SMALL_KANA_MAP: Readonly<Record<string, string>> = {
  あ: 'ぁ',
  い: 'ぃ',
  う: 'ぅ',
  え: 'ぇ',
  お: 'ぉ',
  つ: 'っ',
  や: 'ゃ',
  ゆ: 'ゅ',
  よ: 'ょ',
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  っ: 'つ',
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  づ: 'っ',
};

/** 5 rows (a/i/u/e/o) x 10 columns (a..w), left-to-right gojūon keyboard */
export const BASIC_KEYBOARD_ROWS: ReadonlyArray<ReadonlyArray<string | null>> = [
  ['あ', 'か', 'さ', 'た', 'な', 'は', 'ま', 'や', 'ら', 'わ'],
  ['い', 'き', 'し', 'ち', 'に', 'ひ', 'み', null, 'り', 'を'],
  ['う', 'く', 'す', 'つ', 'ぬ', 'ふ', 'む', 'ゆ', 'る', 'ん'],
  ['え', 'け', 'せ', 'て', 'ね', 'へ', 'め', null, 'れ', 'ー'],
  ['お', 'こ', 'そ', 'と', 'の', 'ほ', 'も', 'よ', 'ろ', null],
];

/** Voiced, semi-voiced, and small kana keyboard (5 rows x 7 columns) */
export const VARIANT_KEYBOARD_ROWS: ReadonlyArray<ReadonlyArray<string | null>> = [
  ['が', 'ざ', 'だ', 'ば', 'ぱ', 'ぁ', 'ゃ'],
  ['ぎ', 'じ', 'ぢ', 'び', 'ぴ', 'ぃ', null],
  ['ぐ', 'ず', 'づ', 'ぶ', 'ぷ', 'ぅ', 'ゅ'],
  ['げ', 'ぜ', 'で', 'べ', 'ぺ', 'ぇ', 'っ'],
  ['ご', 'ぞ', 'ど', 'ぼ', 'ぽ', 'ぉ', 'ょ'],
];

export function katakanaToHiragana(input: string): string {
  return Array.from(input)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= 0x30a1 && code <= 0x30f6) {
        return String.fromCharCode(code - 0x60);
      }
      return ch;
    })
    .join('');
}

export function isPlayableKana(ch: string): boolean {
  return PLAYABLE_KANA_SET.has(ch);
}

export function getKanaMeta(ch: string): KanaMeta | undefined {
  return KANA_META_MAP.get(ch);
}
