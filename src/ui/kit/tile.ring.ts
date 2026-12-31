/**
 * The classes of a tile's ring, around its first child (the picture): a mark when it is the one that is
 * on, else a border that turns to the primary color under the pointer. For `TileButton` and a tile of
 * another layout.
 */
export function tileRing(on: boolean): string {
  return on
    ? "[&>:first-child]:shadow-[0_0_0_2px_var(--mark)]"
    : "[&>:first-child]:shadow-[0_0_0_1px_var(--border-strong)] hover:[&>:first-child]:shadow-[0_0_0_1.5px_var(--primary)]";
}
