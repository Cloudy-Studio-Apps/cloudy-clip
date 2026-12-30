/** The numbers the kit's fields work with. */
export const kitConfig = {
  gradient: {
    /** The fewest and the most stops; keep with `projectConfig.gradient.stops`. */
    stops: { least: 2, most: 8 },
    /** The most degrees an angle goes, either way; keep with `projectConfig.gradient.maxAngle`. */
    maxAngle: 3600,
    /** Decimals of a dragged stop's place on the bar. */
    decimals: 3,
  },
  number: {
    /** Decimals a stepped number keeps, so steps add up without the noise of floating point. */
    decimals: 6,
  },
  paint: {
    /** How far a new gradient's second color goes to black or white. */
    shade: 0.45,
    /** A color under this brightness (0 to 1) is shaded to white, not to black. */
    darkBelow: 0.35,
  },
} as const;
