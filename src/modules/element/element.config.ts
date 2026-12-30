/** The numbers the element module works with: how a panel is put together from declared values. */
export const elementConfig = {
  panel: {
    /** Gap between the orders of an element's sections, so another section can go between two. */
    sectionOrderStep: 10,
    /** Order of the section that collects properties a layout forgot: after every other. */
    forgottenOrder: 10_000,
    /** The most options an enum shows side by side (`segmented`); more go in a list. */
    segmentedOptions: 4,
  },
} as const;
