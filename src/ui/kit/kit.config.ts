/** The numbers the kit works with. */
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
    /** How many steps an arrow key counts for while Shift is held. */
    shiftSteps: 10,
  },
  paint: {
    /** How far a new gradient's second color goes to black or white. */
    shade: 0.45,
    /** A color under this brightness (0 to 1) is shaded to white, not to black. */
    darkBelow: 0.35,
  },
  menu: {
    /** Space kept between a menu or a submenu and the window's edges, in px. */
    edge: 6,
    /** Space between a submenu and its entry, in px. */
    beside: 4,
  },
  drag: {
    /** How far the pointer goes before a press is a drag, in px. */
    threshold: 3,
  },
} as const;
