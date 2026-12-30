/** The numbers and colors the solid module works with. */
export const solidConfig = {
  /** The longest name of a library solid, in characters. */
  nameMax: 200,
  /** The shortest and the longest side, in px. */
  side: { min: 1, max: 16384 },
  /** How long a clip dragged from the library is, in µs. */
  clipDuration: 5_000_000,
  /** What a solid is filled with until told otherwise. */
  defaultFill: "#000000",
  /** What the dialog offers for a new one. */
  newFill: "#2f6fb0",
  /** Quick colors of the dialog. */
  swatches: [
    "#000000",
    "#ffffff",
    "#e8772e",
    "#f0a43a",
    "#e3bd2f",
    "#b7c936",
    "#6f9a3a",
    "#3f9b6e",
    "#2aa5a0",
    "#2f6fb0",
    "#5f9fd6",
    "#8f7ac8",
    "#d4488f",
    "#e88fb5",
    "#c9b79a",
    "#d9a77e",
    "#a8722a",
    "#8a5a3c",
  ],
} as const;
