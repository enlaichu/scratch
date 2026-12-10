import { decodeCode, encodeChar, formatCode, MORSE_TABLE, UNKNOWN_CHAR } from '../code';
import { DecoderEvent, KeyingDecoder } from '../decoder';
import { normalizeSegments, Segment, textToSegments } from '../sequence';
import { clampWpm, decodeThresholds, unitMs } from '../timing';
import { buildTree, pathPrefixes } from '../tree';

/**
 * Feeds segments through a decoder the way the app does: poll at every
 * deadline, then report whatever is still pending after a long silence.
 */
function decodeSegments(segments: readonly Segment[], wpm: number): string {
  const decoder = new KeyingDecoder(wpm);
  let text = '';
  const apply = (events: DecoderEvent[]) => {
    for (const event of events) {
      if (event.type === 'char') text += event.char;
      if (event.type === 'space') text += ' ';
    }
  };
  const drainUntil = (limit: number) => {
    for (let guard = 0; guard < 10; guard += 1) {
      const deadline = decoder.nextDeadline();
      if (deadline === null || deadline > limit) return;
      apply(decoder.poll(deadline));
    }
    throw new Error('poll() made no progress at its own deadline');
  };
  for (const segment of segments) {
    drainUntil(segment.startMs);
    apply(decoder.keyDown(segment.startMs));
    apply(decoder.keyUp(segment.startMs + segment.durationMs));
  }
  const deadline = decoder.nextDeadline();
  if (deadline !== null) apply(decoder.poll(deadline));
  return text;
}

describe('code table', () => {
  it('has a unique code for every character', () => {
    const codes = Object.values(MORSE_TABLE);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('uses only dits and dahs', () => {
    for (const code of Object.values(MORSE_TABLE)) expect(code).toMatch(/^[.-]+$/);
  });

  it('covers A to Z and 0 to 9', () => {
    for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
      expect(encodeChar(char)).toBeDefined();
    }
  });

  it('matches well-known codes', () => {
    expect(encodeChar('S')).toBe('...');
    expect(encodeChar('o')).toBe('---');
    expect(encodeChar('5')).toBe('.....');
    expect(encodeChar('0')).toBe('-----');
    expect(encodeChar('?')).toBe('..--..');
    expect(decodeCode('.-')).toBe('A');
    expect(decodeCode('--.-')).toBe('Q');
  });

  it('returns undefined for characters and codes outside the table', () => {
    expect(encodeChar('#')).toBeUndefined();
    expect(encodeChar('é')).toBeUndefined();
    expect(decodeCode('........')).toBeUndefined();
    expect(decodeCode('')).toBeUndefined();
  });

  it('formats codes for display', () => {
    expect(formatCode('.-')).toBe('· −');
    expect(formatCode('')).toBe('');
  });
});

describe('timing', () => {
  it('follows the PARIS standard', () => {
    expect(unitMs(12)).toBe(100);
    expect(unitMs(20)).toBe(60);
  });

  it('clamps the speed to the supported range', () => {
    expect(clampWpm(1)).toBe(5);
    expect(clampWpm(99)).toBe(30);
    expect(clampWpm(Number.NaN)).toBe(12);
    expect(clampWpm(12.4)).toBe(12);
  });

  it('places thresholds halfway between the ideal durations', () => {
    expect(decodeThresholds(12)).toEqual({ dahMinMs: 200, letterGapMs: 200, wordGapMs: 500 });
  });
});

describe('KeyingDecoder', () => {
  it('classifies presses by length', () => {
    const decoder = new KeyingDecoder(12);
    decoder.keyDown(0);
    expect(decoder.keyUp(199)).toEqual([{ type: 'element', element: '.', code: '.' }]);
    decoder.keyDown(300);
    expect(decoder.keyUp(500)).toEqual([{ type: 'element', element: '-', code: '.-' }]);
    expect(decoder.pendingCode).toBe('.-');
  });

  it('emits the letter at the letter gap and the space at the word gap', () => {
    const decoder = new KeyingDecoder(12);
    decoder.keyDown(0);
    decoder.keyUp(100);
    expect(decoder.nextDeadline()).toBe(300);
    expect(decoder.poll(299)).toEqual([]);
    expect(decoder.poll(300)).toEqual([{ type: 'char', char: 'E', code: '.' }]);
    expect(decoder.nextDeadline()).toBe(600);
    expect(decoder.poll(599)).toEqual([]);
    expect(decoder.poll(600)).toEqual([{ type: 'space' }]);
    expect(decoder.nextDeadline()).toBeNull();
    expect(decoder.poll(100000)).toEqual([]);
  });

  it('reports a missed gap on the next key-down', () => {
    const decoder = new KeyingDecoder(12);
    decoder.keyDown(0);
    decoder.keyUp(100);
    expect(decoder.keyDown(2000)).toEqual([
      { type: 'char', char: 'E', code: '.' },
      { type: 'space' },
    ]);
  });

  it('keeps one letter together while the gaps stay short', () => {
    const decoder = new KeyingDecoder(12);
    decoder.keyDown(0);
    decoder.keyUp(100);
    expect(decoder.keyDown(250)).toEqual([]);
    decoder.keyUp(350);
    expect(decoder.pendingCode).toBe('..');
  });

  it('marks unknown sequences', () => {
    const decoder = new KeyingDecoder(12);
    for (let i = 0; i < 8; i += 1) {
      decoder.keyDown(i * 200);
      decoder.keyUp(i * 200 + 100);
    }
    const deadline = decoder.nextDeadline();
    expect(deadline).not.toBeNull();
    expect(decoder.poll(deadline as number)).toEqual([
      { type: 'char', char: UNKNOWN_CHAR, code: '........' },
    ]);
  });

  it('ignores repeated edges', () => {
    const decoder = new KeyingDecoder(12);
    expect(decoder.keyUp(0)).toEqual([]);
    decoder.keyDown(10);
    expect(decoder.keyDown(20)).toEqual([]);
    expect(decoder.isDown).toBe(true);
    expect(decoder.keyUp(60)).toHaveLength(1);
    expect(decoder.keyUp(70)).toEqual([]);
  });

  it('does not emit a space before any letter', () => {
    const decoder = new KeyingDecoder(12);
    expect(decoder.poll(5000)).toEqual([]);
    expect(decoder.nextDeadline()).toBeNull();
  });

  it('always makes progress when polled at its own deadline', () => {
    // 13 WPM gives a unit of 92.307... ms, which exposes rounding errors.
    for (const wpm of [7, 9, 11, 13, 17, 19, 23, 29]) {
      const decoder = new KeyingDecoder(wpm);
      for (let i = 0; i < 200; i += 1) {
        const start = i * 1234.567;
        decoder.keyDown(start);
        decoder.keyUp(start + 33.333);
        const letterDeadline = decoder.nextDeadline() as number;
        expect(decoder.poll(letterDeadline)).toHaveLength(1);
        const wordDeadline = decoder.nextDeadline() as number;
        expect(decoder.poll(wordDeadline)).toEqual([{ type: 'space' }]);
        expect(decoder.nextDeadline()).toBeNull();
      }
    }
  });

  it('flushes and resets', () => {
    const decoder = new KeyingDecoder(12);
    decoder.keyDown(0);
    decoder.keyUp(300);
    expect(decoder.flush()).toEqual([{ type: 'char', char: 'T', code: '-' }]);
    expect(decoder.flush()).toEqual([]);
    expect(decoder.nextDeadline()).toBeNull();
    decoder.keyDown(1000);
    decoder.keyUp(1050);
    decoder.reset();
    expect(decoder.pendingCode).toBe('');
    expect(decoder.nextDeadline()).toBeNull();
  });

  it('applies a new speed to later presses', () => {
    const decoder = new KeyingDecoder(12);
    decoder.setWpm(6);
    decoder.keyDown(0);
    expect(decoder.keyUp(300)[0]).toMatchObject({ element: '.' });
  });
});

describe('textToSegments', () => {
  it('times a single letter', () => {
    expect(textToSegments('A', 12).segments).toEqual([
      { startMs: 0, durationMs: 100 },
      { startMs: 200, durationMs: 300 },
    ]);
  });

  it('uses 3 units between letters and 7 between words', () => {
    const { segments, totalMs } = textToSegments('E E', 12);
    expect(segments).toEqual([
      { startMs: 0, durationMs: 100 },
      { startMs: 800, durationMs: 100 },
    ]);
    expect(totalMs).toBe(900);
    expect(textToSegments('EE', 12).segments[1].startMs).toBe(400);
  });

  it('makes PARIS plus its word gap exactly 50 units long', () => {
    const { segments } = textToSegments('PARIS PARIS', 12);
    const secondWordStart = segments[segments.length / 2].startMs;
    expect(secondWordStart).toBe(50 * 100);
  });

  it('skips unsupported characters and collapses whitespace', () => {
    const encoded = textToSegments('  #E \n\t E##', 12);
    expect(encoded.skipped).toEqual(['#']);
    expect(encoded.segments).toHaveLength(2);
    expect(encoded.segments[1].startMs).toBe(800);
  });

  it('returns nothing for empty input', () => {
    expect(textToSegments('', 12)).toEqual({ segments: [], totalMs: 0, skipped: [] });
    expect(textToSegments('   ', 12).segments).toEqual([]);
  });
});

describe('encode then decode', () => {
  const allChars = Object.keys(MORSE_TABLE).join('');

  it.each([5, 12, 13, 20, 30])('round-trips every character at %i WPM', (wpm) => {
    expect(decodeSegments(textToSegments(allChars, wpm).segments, wpm)).toBe(allChars);
  });

  it('round-trips words', () => {
    const text = 'CQ CQ DE TEST 73';
    expect(decodeSegments(textToSegments(text, 18).segments, 18)).toBe(text);
  });

  it('tolerates sloppy but reasonable timing', () => {
    // "AN" at 12 WPM with every duration off by up to 40 percent.
    const segments: Segment[] = [
      { startMs: 0, durationMs: 140 },
      { startMs: 280, durationMs: 220 },
      { startMs: 780, durationMs: 380 },
      { startMs: 1220, durationMs: 60 },
    ];
    expect(decodeSegments(segments, 12)).toBe('AN');
  });
});

describe('normalizeSegments', () => {
  it('rejects anything that is not a list of segments', () => {
    expect(normalizeSegments(null)).toEqual([]);
    expect(normalizeSegments('x')).toEqual([]);
    expect(normalizeSegments([1, null, {}, { startMs: 'a', durationMs: 1 }])).toEqual([]);
    expect(normalizeSegments([{ startMs: 0, durationMs: 0 }])).toEqual([]);
    expect(normalizeSegments([{ startMs: -5, durationMs: 10 }])).toEqual([]);
    expect(normalizeSegments([{ startMs: 0, durationMs: Number.POSITIVE_INFINITY }])).toEqual([]);
  });

  it('sorts, shifts to zero and removes overlaps', () => {
    expect(
      normalizeSegments([
        { startMs: 500, durationMs: 100 },
        { startMs: 100, durationMs: 100 },
        { startMs: 150, durationMs: 100 },
        { startMs: 160, durationMs: 10 },
      ]),
    ).toEqual([
      { startMs: 0, durationMs: 100 },
      { startMs: 100, durationMs: 50 },
      { startMs: 400, durationMs: 100 },
    ]);
  });
});

describe('decoding tree', () => {
  const tree = buildTree();
  const byCode = new Map(tree.map((node) => [node.code, node]));

  it('starts at an unlabeled root', () => {
    expect(tree[0]).toEqual({ code: '', char: undefined, depth: 0, x: 0.5 });
  });

  it('contains every letter and digit', () => {
    const chars = new Set(tree.map((node) => node.char));
    for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') expect(chars.has(char)).toBe(true);
  });

  it('includes the parent of every node', () => {
    for (const node of tree) {
      if (node.code !== '') expect(byCode.has(node.code.slice(0, -1))).toBe(true);
    }
  });

  it('puts dits on the left and dahs on the right', () => {
    expect(byCode.get('.')!.x).toBeLessThan(0.5);
    expect(byCode.get('-')!.x).toBeGreaterThan(0.5);
    expect(byCode.get('.-')!.x).toBeGreaterThan(byCode.get('..')!.x);
    expect(byCode.get('.....')!.x).toBeCloseTo(0.5 / 32);
    expect(byCode.get('-----')!.x).toBeCloseTo(31.5 / 32);
  });

  it('never places two nodes at the same spot', () => {
    const spots = new Set(tree.map((node) => `${node.depth}:${node.x}`));
    expect(spots.size).toBe(tree.length);
  });

  it('lists the nodes visited while keying a code', () => {
    expect(pathPrefixes('.-.')).toEqual(['', '.', '.-', '.-.']);
    expect(pathPrefixes('')).toEqual(['']);
  });
});
