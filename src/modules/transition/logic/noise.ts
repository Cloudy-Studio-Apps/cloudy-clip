import { hashSeed } from "@/core";
import type { BlockGrid } from "../transition.types";

/**
 * One threshold in [0, 1) per block of a grid, row by row. It comes from the block's own column and row, so
 * another size of grid doesn't deal them again.
 */
export function blockMask({ col, row, cols, rows }: BlockGrid, seed: string): Float32Array {
  const from = hashSeed(seed);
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
