/** Compact dictionary tuple stored in public/data/kotoba/dictionary.json: [reading, display, gloss] */
export type CompactWordTuple = [string, string, string];

export interface KotobaDictionaryPayload {
  source: string;
  version: string;
  answerCount: number;
  totalValidCount: number;
  answers: CompactWordTuple[];
  /** Concatenated 4-kana extra valid guess words */
  extraValid: string;
}

export interface KotobaWord {
  reading: string;
  display: string;
  gloss: string;
}
