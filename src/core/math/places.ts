import type { PlaceOrder } from "./math.types";

/** How far each of `count` things is from the middle one, in whole steps. */
const fromMiddle = (keys: readonly string[]) =>
  keys.map((_, i) => Math.floor(Math.abs(i - (keys.length - 1) / 2)));

/**
 * The place of each thing in an order, given their keys in their natural order. Two can share a place.
 * `random` goes by the sorted keys, so the keys have to be random themselves (ids) for it to shuffle.
 */
export const PLACES: Record<PlaceOrder, (keys: readonly string[]) => number[]> = {
  forward: (keys) => keys.map((_, i) => i),
  backward: (keys) => keys.map((_, i) => keys.length - 1 - i),
  middle: fromMiddle,
  edges: (keys) => fromMiddle(keys).map((place) => Math.floor((keys.length - 1) / 2) - place),
  random(keys) {
    const sorted = [...keys].sort();
    return keys.map((key) => sorted.indexOf(key));
  },
};
