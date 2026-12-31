/** The numbers of the space module. */
export const spaceConfig = {
  /** Where the group and its section stand: after Transform (900), before Composite (910). */
  order: 905,
  drag: {
    /** How far a drag of the turn handle turns or tilts, in degrees per screen px. */
    degrees: 0.5,
    /** How far an arrow key on it does, in degrees. */
    key: 5,
  },
  handle: {
    /** Its overlay, and who it is when it takes the canvas. */
    id: "space.turn",
    /** Its width and height, in screen px; how far out it stands is the rotate handle's (`transformConfig`). */
    size: 16,
    /** Which way each arrow key drags it (x to the right, y down). */
    arrows: {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    } as Partial<Record<string, readonly [number, number]>>,
  },
  depth: {
    /** Where the Depth slider ends either way, and its step, in output px. */
    slider: 2000,
    step: 10,
  },
} as const;
