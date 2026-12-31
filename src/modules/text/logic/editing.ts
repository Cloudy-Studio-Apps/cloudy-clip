import type { TextProps, TextStylePatch } from "../text.types";

/**
 * What ending an in-place edit does: nothing when the words did not change, a revert when they
 * were emptied (a text clip never has blank words), else a commit.
 */
export function editCommitAction(before: string, after: string): "none" | "revert" | "commit" {
  if (after === before) return "none";
  if (after.trim() === "") return "revert";
  return "commit";
}

/**
 * Live style that makes the canvas draw nothing visible while the editor shows the words. It
 * keeps size, font and spacing, so the box (and the selection outline) stays the same, and plays
 * nothing: no cursor and no box on its way in shows behind the editor.
 */
export const EDIT_HIDDEN_STYLE: TextStylePatch & Pick<TextProps, "animations"> = {
  fill: { opacity: 0 },
  shadow: { enabled: false },
  outline: { enabled: false },
  background: { opacity: 0 },
  animations: [],
};
