import type { ScreenPoint } from "../keyframe.types";

/**
 * Where the popover of the selected keys opens when no press says: at the first of their diamonds that
 * shows in the panel, else (scrolled away, folded, or in Curves) in the panel's middle.
 */
export function editorPlace(panel: HTMLElement): ScreenPoint {
  const middle = (el: Element): ScreenPoint => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  };
  for (const diamond of panel.querySelectorAll("[data-key-ref][data-selected]")) {
    const at = middle(diamond);
    // Asked of the screen, since what scrolls or clips the bands hides a diamond too.
    if (document.elementsFromPoint(at.x, at.y).includes(diamond)) return at;
  }
  return middle(panel);
}
