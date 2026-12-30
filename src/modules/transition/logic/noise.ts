import type { BlockGrid } from "../transition.types";

function hashString(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/** A deterministic random generator in [0, 1) (mulberry32 over a string hash). */
export function seededRandom(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One threshold in [0, 1) per block of a grid, row by row. It comes from the block's own column and row, so
 * another size of grid doesn't deal them again.
 */
export function blockMask({ col, row, cols, rows }: BlockGrid, seed: string): Float32Array {
  const from = hashString(seed);
  const out = new Float32Array(cols * rows);
  for (let i = 0; i < out.length; i++) {
    let h = from ^ Math.imul(col + (i % cols), 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) ^ Math.imul(row + Math.floor(i / cols), 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
    h = Math.imul(h ^ (h >>> 16), 0x165667b1);
    out[i] = ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
  return out;
}
