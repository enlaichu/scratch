import { decodeCode, MORSE_TABLE } from './code';

/**
 * The Morse decoding tree: start at the root, step left for a dit and right
 * for a dah, and the node you land on is the character.
 */
export interface TreeNode {
  /** Path from the root, for example '.-' for A. Empty for the root. */
  code: string;
  /** Character at this node, if the code is a complete character. */
  char?: string;
  depth: number;
  /** Horizontal position from 0 (far left) to 1 (far right). */
  x: number;
}

/** Depth 5 covers every letter and digit plus four punctuation marks. */
export const TREE_DEPTH = 5;

function positionOf(code: string): number {
  let index = 0;
  for (const element of code) index = index * 2 + (element === '-' ? 1 : 0);
  return (index + 0.5) / 2 ** code.length;
}

/**
 * Every node that is a character, or lies on the way to one, down to
 * `maxDepth`. Sorted by depth, then left to right.
 */
export function buildTree(maxDepth: number = TREE_DEPTH): TreeNode[] {
  const codes = new Set<string>(['']);
  for (const code of Object.values(MORSE_TABLE)) {
    if (code.length > maxDepth) continue;
    for (let length = 1; length <= code.length; length += 1) {
      codes.add(code.slice(0, length));
    }
  }
  return [...codes]
    .map((code) => ({
      code,
      char: decodeCode(code),
      depth: code.length,
      x: positionOf(code),
    }))
    .sort((a, b) => a.depth - b.depth || a.x - b.x);
}

/** '.-.' gives ['', '.', '.-', '.-.']: the nodes visited while keying it. */
export function pathPrefixes(code: string): string[] {
  const prefixes = [''];
  for (let length = 1; length <= code.length; length += 1) {
    prefixes.push(code.slice(0, length));
  }
  return prefixes;
}
