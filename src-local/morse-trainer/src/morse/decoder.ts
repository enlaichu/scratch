import { decodeCode, MorseElement, UNKNOWN_CHAR } from './code';
import { decodeThresholds, DecodeThresholds } from './timing';

export type DecoderEvent =
  /** A dit or dah was keyed. `code` is the sequence of the letter so far. */
  | { type: 'element'; element: MorseElement; code: string }
  /** A letter gap passed. `char` is UNKNOWN_CHAR when `code` matches nothing. */
  | { type: 'char'; char: string; code: string }
  /** A word gap passed. */
  | { type: 'space' };

/**
 * Turns key-down and key-up timestamps into Morse elements, characters and
 * word spaces.
 *
 * The decoder holds no timers and never reads a clock. The caller passes every
 * timestamp in milliseconds, which keeps live keying and scheduled playback on
 * the same code path and makes the timing rules testable.
 *
 * Typical use:
 *   keyDown(t) / keyUp(t)  on every key edge
 *   nextDeadline()         tells the caller when to call poll() next
 *   poll(t)                emits the character or space once the gap has passed
 */
export class KeyingDecoder {
  private thresholds: DecodeThresholds;
  private downAt: number | null = null;
  private lastUpAt: number | null = null;
  private code = '';
  private spaceArmed = false;

  constructor(wpm: number) {
    this.thresholds = decodeThresholds(wpm);
  }

  setWpm(wpm: number): void {
    this.thresholds = decodeThresholds(wpm);
  }

  get pendingCode(): string {
    return this.code;
  }

  get isDown(): boolean {
    return this.downAt !== null;
  }

  /** Forgets all pending input without emitting anything. */
  reset(): void {
    this.downAt = null;
    this.lastUpAt = null;
    this.code = '';
    this.spaceArmed = false;
  }

  keyDown(t: number): DecoderEvent[] {
    if (this.downAt !== null) return [];
    // A gap that ended with this press may still need to be reported, for
    // example when the caller's timer fired late.
    const events = this.poll(t);
    this.downAt = t;
    return events;
  }

  keyUp(t: number): DecoderEvent[] {
    if (this.downAt === null) return [];
    const heldMs = Math.max(0, t - this.downAt);
    const element: MorseElement = heldMs >= this.thresholds.dahMinMs ? '-' : '.';
    this.downAt = null;
    this.lastUpAt = t;
    this.code += element;
    return [{ type: 'element', element, code: this.code }];
  }

  poll(t: number): DecoderEvent[] {
    if (this.downAt !== null || this.lastUpAt === null) return [];
    // Compare against the same sums nextDeadline() returns. Checking
    // `t - lastUpAt >= gap` instead can fail at the exact deadline because of
    // floating-point rounding, and the caller would then wait forever.
    const events: DecoderEvent[] = [];
    if (this.code !== '' && t >= this.lastUpAt + this.thresholds.letterGapMs) {
      events.push({
        type: 'char',
        char: decodeCode(this.code) ?? UNKNOWN_CHAR,
        code: this.code,
      });
      this.code = '';
      this.spaceArmed = true;
    }
    if (this.spaceArmed && this.code === '' && t >= this.lastUpAt + this.thresholds.wordGapMs) {
      events.push({ type: 'space' });
      this.spaceArmed = false;
    }
    return events;
  }

  /** Emits the pending letter right away, ignoring the gap rule. */
  flush(): DecoderEvent[] {
    if (this.downAt !== null || this.code === '') return [];
    const events: DecoderEvent[] = [
      { type: 'char', char: decodeCode(this.code) ?? UNKNOWN_CHAR, code: this.code },
    ];
    this.code = '';
    this.spaceArmed = false;
    return events;
  }

  /** The time at which poll() will next emit an event, or null if none is due. */
  nextDeadline(): number | null {
    if (this.downAt !== null || this.lastUpAt === null) return null;
    if (this.code !== '') return this.lastUpAt + this.thresholds.letterGapMs;
    if (this.spaceArmed) return this.lastUpAt + this.thresholds.wordGapMs;
    return null;
  }
}
