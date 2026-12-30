/** The values the inspector's controls work with. */
export const inspectorConfig = {
  /** Quick colors offered by every color field and gradient stop. */
  swatches: ["#ffffff", "#1f2430", "#f2a385", "#8cc4f0", "#f5d97a", "#b9a3f0"],
  /** What a color or a fill shows when there is no value to show. */
  fallbackColor: "#000000",
  recents: {
    /** Colors kept in the picker's "Recent" row. */
    most: 12,
    /** Where the list is saved between sessions (`localStorage`). */
    storageKey: "cloudy-clip.colors.recent",
  },
} as const;
