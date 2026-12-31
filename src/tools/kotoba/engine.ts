import { getKanaMeta } from './kana.ts';

export const WORD_LENGTH = 4;
export const MAX_ATTEMPTS = 10;

export type TileStatus = 'correct' | 'present' | 'absent';

export type PositionalHint = 'close' | 'consonant' | 'vowel' | null;

export interface EvaluatedTile {
  char: string;
  status: TileStatus;
  /** Kotobade Asobou positional clue comparing guess[i] against solution[i] */
  hint: PositionalHint;
  /** True when guess[i] is absent, but a dakuten/handakuten/small variant exists elsewhere in solution */
  closeElsewhere: boolean;
}

const STATUS_PRIORITY: Record<TileStatus, number> = {
  absent: 1,
  present: 2,
  correct: 3,
};

export function evaluateGuess(guess: string, solution: string): EvaluatedTile[] {
  const gChars = Array.from(guess);
  const sChars = Array.from(solution);

  const statuses: TileStatus[] = new Array(WORD_LENGTH).fill('absent');
  const remainingCounts = new Map<string, number>();

  // Pass 1: exact positional matches (green)
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (gChars[i] === sChars[i]) {
      statuses[i] = 'correct';
    } else {
      remainingCounts.set(sChars[i], (remainingCounts.get(sChars[i]) ?? 0) + 1);
    }
  }

  // Pass 2: exact kana present in wrong position (yellow), respecting multiplicity
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (statuses[i] === 'correct') continue;
    const avail = remainingCounts.get(gChars[i]) ?? 0;
    if (avail > 0) {
      statuses[i] = 'present';
      remainingCounts.set(gChars[i], avail - 1);
    }
  }

  // Remaining solution bases for close-elsewhere detection
  const remainingBases = new Set<string>();
  for (const [ch, count] of remainingCounts.entries()) {
    if (count > 0) {
      const meta = getKanaMeta(ch);
      if (meta) remainingBases.add(meta.base);
    }
  }

  // Pass 3: Kotobade Asobou phonological hints against solution[i]
  return gChars.map((ch, i) => {
    const status = statuses[i];
    if (status === 'correct') {
      return { char: ch, status, hint: null, closeElsewhere: false };
    }

    const gMeta = getKanaMeta(ch);
    const sMeta = getKanaMeta(sChars[i]);
    let hint: PositionalHint = null;

    if (gMeta && sMeta && gMeta.row !== 'long' && sMeta.row !== 'long') {
      if (gMeta.base === sMeta.base && ch !== sChars[i]) {
        // Same base kana at this exact slot (e.g., た vs だ, つ vs っ, は vs ば/ぱ)
        hint = 'close';
      } else if (gMeta.row === sMeta.row) {
        // Same gojūon row / consonant group (e.g., か vs き)
        hint = 'consonant';
      } else if (gMeta.col !== null && gMeta.col === sMeta.col) {
        // Same gojūon column / vowel group (e.g., ま vs か)
        hint = 'vowel';
      }
    }

    const closeElsewhere =
      status === 'absent' &&
      hint !== 'close' &&
      Boolean(gMeta && gMeta.row !== 'long' && remainingBases.has(gMeta.base));

    return { char: ch, status, hint, closeElsewhere };
  });
}

export function validateHardMode(
  guess: string,
  previousGuesses: EvaluatedTile[][],
): string | null {
  if (previousGuesses.length === 0) return null;

  const guessChars = Array.from(guess);

  // 1. Revealed green positions (🟩): exact kana locked at slot i
  for (const row of previousGuesses) {
    for (let i = 0; i < WORD_LENGTH; i += 1) {
      const tile = row[i];
      if (tile.status === 'correct' && guessChars[i] !== tile.char) {
        return `第 ${i + 1} 位必须使用「${tile.char}」（🟩）`;
      }
    }
  }

  // 2. Positional constraints from yellow / absent / ◎ / ↕ / ↔
  for (const row of previousGuesses) {
    for (let i = 0; i < WORD_LENGTH; i += 1) {
      const tile = row[i];
      if (tile.status === 'correct') continue;

      const gCh = guessChars[i];
      const gMeta = getKanaMeta(gCh);
      const tMeta = getKanaMeta(tile.char);

      // Yellow tile means this kana belongs in the word, but NOT at this slot
      if (tile.status === 'present' && gCh === tile.char) {
        return `第 ${i + 1} 位不能再使用「${tile.char}」（🟨 位于其他位置）`;
      }

      // ◎ Close variant at this exact slot (same base kana, different char)
      if (tile.hint === 'close' && tMeta) {
        if (!gMeta || gMeta.base !== tMeta.base || gCh === tile.char) {
          return `第 ${i + 1} 位必须是「${tile.char}」的清浊 / 大小变体（◎）`;
        }
      }

      // ↕ Same consonant row at this exact slot (and not same base)
      if (tile.hint === 'consonant' && tMeta) {
        if (!gMeta || gMeta.row !== tMeta.row || gMeta.base === tMeta.base) {
          return `第 ${i + 1} 位必须与「${tile.char}」同行（↕）`;
        }
      }

      // ↔ Same vowel column at this exact slot (and not same row)
      if (tile.hint === 'vowel' && tMeta && tMeta.col !== null) {
        if (!gMeta || gMeta.col !== tMeta.col || gMeta.row === tMeta.row) {
          return `第 ${i + 1} 位必须与「${tile.char}」同段（↔）`;
        }
      }
    }
  }

  // 3. Global multiplicity bounds: min counts from 🟩+🟨, max counts from ⬜ absent
  const minCounts = new Map<string, number>();
  const maxCounts = new Map<string, number>();

  for (const row of previousGuesses) {
    const rowRevealed = new Map<string, number>();
    const rowAbsent = new Set<string>();

    for (const tile of row) {
      if (tile.status === 'correct' || tile.status === 'present') {
        rowRevealed.set(tile.char, (rowRevealed.get(tile.char) ?? 0) + 1);
      } else {
        rowAbsent.add(tile.char);
      }
    }

    for (const [ch, cnt] of rowRevealed.entries()) {
      if (cnt > (minCounts.get(ch) ?? 0)) {
        minCounts.set(ch, cnt);
      }
    }

    for (const ch of rowAbsent) {
      const exactCap = rowRevealed.get(ch) ?? 0;
      const prevCap = maxCounts.get(ch);
      if (prevCap === undefined || exactCap < prevCap) {
        maxCounts.set(ch, exactCap);
      }
    }
  }

  const guessCounts = new Map<string, number>();
  for (const ch of guessChars) {
    guessCounts.set(ch, (guessCounts.get(ch) ?? 0) + 1);
  }

  for (const [ch, minCnt] of minCounts.entries()) {
    const actual = guessCounts.get(ch) ?? 0;
    if (actual < minCnt) {
      return minCnt > 1
        ? `猜测至少需要包含 ${minCnt} 个「${ch}」`
        : `猜测必须包含已提示的「${ch}」`;
    }
  }

  for (const [ch, maxCnt] of maxCounts.entries()) {
    const actual = guessCounts.get(ch) ?? 0;
    if (actual > maxCnt) {
      return maxCnt === 0
        ? `「${ch}」已被排除，不能再使用`
        : `谜底最多只包含 ${maxCnt} 个「${ch}」`;
    }
  }

  // 4. ○ Close variant elsewhere in the word
  for (const row of previousGuesses) {
    for (const tile of row) {
      if (!tile.closeElsewhere) continue;
      const tMeta = getKanaMeta(tile.char);
      if (!tMeta) continue;
      const hasVariant = guessChars.some((ch) => {
        if (ch === tile.char) return false;
        const m = getKanaMeta(ch);
        return Boolean(m && m.base === tMeta.base);
      });
      if (!hasVariant) {
        return `猜测必须包含「${tile.char}」的清浊 / 大小变体（○）`;
      }
    }
  }

  // 5. Exact negative-hint & full consistency check:
  // If `guess` were the secret answer, re-evaluating every prior guess against `guess`
  // must reproduce the exact same statuses, positional hints, and closeElsewhere flags.
  for (let r = 0; r < previousGuesses.length; r += 1) {
    const observedRow = previousGuesses[r];
    const prevWord = observedRow.map((t) => t.char).join('');
    const simulatedRow = evaluateGuess(prevWord, guess);

    for (let i = 0; i < WORD_LENGTH; i += 1) {
      const obs = observedRow[i];
      const sim = simulatedRow[i];

      if (obs.hint !== sim.hint) {
        if (obs.hint !== 'close' && sim.hint === 'close') {
          return `第 ${i + 1} 位不能是「${obs.char}」的清浊 / 大小变体（未出现 ◎）`;
        }
        if (obs.hint !== 'consonant' && sim.hint === 'consonant') {
          return `第 ${i + 1} 位不能与「${obs.char}」同行（未出现 ↕）`;
        }
        if (obs.hint !== 'vowel' && sim.hint === 'vowel') {
          return `第 ${i + 1} 位不能与「${obs.char}」同段（未出现 ↔）`;
        }
      }

      if (!obs.closeElsewhere && sim.closeElsewhere) {
        return `「${obs.char}」的清浊 / 大小变体已被排除（未出现 ○）`;
      }

      if (obs.status !== sim.status || obs.hint !== sim.hint || obs.closeElsewhere !== sim.closeElsewhere) {
        return `与第 ${r + 1} 次猜测第 ${i + 1} 位「${obs.char}」的提示矛盾`;
      }
    }
  }

  return null;
}

export function buildKeyboardStatuses(
  evaluatedRows: EvaluatedTile[][],
): Record<string, TileStatus> {
  const map: Record<string, TileStatus> = {};

  for (const row of evaluatedRows) {
    for (const tile of row) {
      const prev = map[tile.char];
      if (!prev || STATUS_PRIORITY[tile.status] > STATUS_PRIORITY[prev]) {
        map[tile.char] = tile.status;
      }
    }
  }

  return map;
}
