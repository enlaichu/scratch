/**
 * International Morse code table (ITU-R M.1677-1).
 * A code is written with '.' for a dit and '-' for a dah.
 */
export type MorseElement = '.' | '-';

export const MORSE_TABLE: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  '.': '.-.-.-',
  ',': '--..--',
  ':': '---...',
  '?': '..--..',
  "'": '.----.',
  '-': '-....-',
  '/': '-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '"': '.-..-.',
  '=': '-...-',
  '+': '.-.-.',
  '@': '.--.-.',
};

const CODE_TO_CHAR: ReadonlyMap<string, string> = new Map(
  Object.entries(MORSE_TABLE).map(([char, code]) => [code, char]),
);

/** Shown in the decoded text when a keyed sequence matches no character. */
export const UNKNOWN_CHAR = '�';

/** Longest code in the table. Anything longer cannot be a valid character. */
export const MAX_CODE_LENGTH = Math.max(
  ...Object.values(MORSE_TABLE).map((code) => code.length),
);

export function encodeChar(char: string): string | undefined {
  return MORSE_TABLE[char.toUpperCase()];
}

export function decodeCode(code: string): string | undefined {
  return CODE_TO_CHAR.get(code);
}

/** Turns '.-' into '· −' for display. */
export function formatCode(code: string): string {
  return code
    .split('')
    .map((element) => (element === '.' ? '·' : '−'))
    .join(' ');
}
