/**
 * Morse timing, based on the PARIS standard: one word is 50 units long,
 * so one unit lasts 1200 / WPM milliseconds.
 *
 *   dit            1 unit
 *   dah            3 units
 *   element gap    1 unit
 *   letter gap     3 units
 *   word gap       7 units
 */
export const MIN_WPM = 5;
export const MAX_WPM = 30;
export const DEFAULT_WPM = 12;

export const DIT_UNITS = 1;
export const DAH_UNITS = 3;
export const ELEMENT_GAP_UNITS = 1;
export const LETTER_GAP_UNITS = 3;
export const WORD_GAP_UNITS = 7;

export function clampWpm(wpm: number): number {
  if (!Number.isFinite(wpm)) return DEFAULT_WPM;
  return Math.min(MAX_WPM, Math.max(MIN_WPM, Math.round(wpm)));
}

export function unitMs(wpm: number): number {
  return 1200 / clampWpm(wpm);
}

export interface DecodeThresholds {
  /** A press at least this long counts as a dah. */
  dahMinMs: number;
  /** A pause at least this long ends the current letter. */
  letterGapMs: number;
  /** A pause at least this long ends the current word. */
  wordGapMs: number;
}

/**
 * Each threshold sits halfway between the two ideal durations it separates,
 * which gives the sender the same tolerance on both sides.
 */
export function decodeThresholds(wpm: number): DecodeThresholds {
  const unit = unitMs(wpm);
  return {
    dahMinMs: ((DIT_UNITS + DAH_UNITS) / 2) * unit,
    letterGapMs: ((ELEMENT_GAP_UNITS + LETTER_GAP_UNITS) / 2) * unit,
    wordGapMs: ((LETTER_GAP_UNITS + WORD_GAP_UNITS) / 2) * unit,
  };
}
