/** How much red, green and blue count in how light a color looks (Rec.709 luma). */
export const LUMA = [0.2126, 0.7152, 0.0722] as const;

export function luma(rgb: readonly [number, number, number]): number {
  return LUMA[0] * rgb[0] + LUMA[1] * rgb[1] + LUMA[2] * rgb[2];
}
