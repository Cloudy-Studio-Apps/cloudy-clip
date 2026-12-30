/** Whether a key press moves the focus: Tab or Shift+Tab. With Ctrl, Alt or Cmd it is the system's, or an app's. */
export const isTab = ({ key, ctrlKey, altKey, metaKey }: KeyboardEvent): boolean =>
  key === "Tab" && !ctrlKey && !altKey && !metaKey;
