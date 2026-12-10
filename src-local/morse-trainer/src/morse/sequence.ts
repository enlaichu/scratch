import { encodeChar } from './code';
import {
  DAH_UNITS,
  DIT_UNITS,
  ELEMENT_GAP_UNITS,
  LETTER_GAP_UNITS,
  unitMs,
  WORD_GAP_UNITS,
} from './timing';

/** One stretch of key-down time. */
export interface Segment {
  startMs: number;
  durationMs: number;
}

export interface EncodedText {
  segments: Segment[];
  /** Time from the first key-down to the last key-up. */
  totalMs: number;
  /** Characters that have no Morse code and were left out, without duplicates. */
  skipped: string[];
}

/** Builds perfectly timed keying for a text at the given speed. */
export function textToSegments(text: string, wpm: number): EncodedText {
  const unit = unitMs(wpm);
  const segments: Segment[] = [];
  const skipped = new Set<string>();
  let cursor = 0;
  let pendingGapUnits = 0;

  for (const rawChar of text) {
    if (/\s/.test(rawChar)) {
      if (segments.length > 0) pendingGapUnits = WORD_GAP_UNITS;
      continue;
    }
    const code = encodeChar(rawChar);
    if (code === undefined) {
      skipped.add(rawChar);
      continue;
    }
    cursor += pendingGapUnits * unit;
    for (let i = 0; i < code.length; i += 1) {
      if (i > 0) cursor += ELEMENT_GAP_UNITS * unit;
      const durationMs = (code[i] === '.' ? DIT_UNITS : DAH_UNITS) * unit;
      segments.push({ startMs: cursor, durationMs });
      cursor += durationMs;
    }
    pendingGapUnits = LETTER_GAP_UNITS;
  }

  return { segments, totalMs: segmentsEndMs(segments), skipped: [...skipped] };
}

export function segmentsEndMs(segments: readonly Segment[]): number {
  let end = 0;
  for (const segment of segments) {
    end = Math.max(end, segment.startMs + segment.durationMs);
  }
  return end;
}

/**
 * Cleans up a list of segments from storage or from a recording: drops
 * malformed entries, sorts by start time, removes overlaps and shifts the
 * first key-down to time zero.
 */
export function normalizeSegments(input: unknown): Segment[] {
  if (!Array.isArray(input)) return [];
  const valid: Segment[] = [];
  for (const item of input) {
    if (typeof item !== 'object' || item === null) continue;
    const { startMs, durationMs } = item as Partial<Segment>;
    if (typeof startMs !== 'number' || typeof durationMs !== 'number') continue;
    if (!Number.isFinite(startMs) || !Number.isFinite(durationMs)) continue;
    if (startMs < 0 || durationMs <= 0) continue;
    valid.push({ startMs, durationMs });
  }
  valid.sort((a, b) => a.startMs - b.startMs);

  const result: Segment[] = [];
  const offset = valid.length > 0 ? valid[0].startMs : 0;
  let previousEnd = 0;
  for (const segment of valid) {
    const startMs = Math.max(segment.startMs - offset, previousEnd);
    const endMs = segment.startMs - offset + segment.durationMs;
    if (endMs <= startMs) continue;
    result.push({ startMs, durationMs: endMs - startMs });
    previousEnd = endMs;
  }
  return result;
}
