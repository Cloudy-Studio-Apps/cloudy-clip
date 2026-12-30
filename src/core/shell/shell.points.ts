import { definePoint } from "../module/points";
import type {
  AppMenuItem,
  AppOverlay,
  AppPage,
  AppPageGroup,
  Keybinding,
  KeyPress,
  KeyShortcut,
  LayoutPanel,
  TopBarItem,
} from "./shell.types";

/** Panels of the editor layout. The app shell places them by slot. */
export const layoutPanels = definePoint<LayoutPanel>("shell.layoutPanels", {
  keyOf: (panel) => panel.id,
});

/** Pieces of the top bar. The app shell places them by slot. */
export const topBarItems = definePoint<TopBarItem>("shell.topBarItems", {
  keyOf: (item) => item.id,
});

/** Layers over the whole window, such as dialogs and pointers. The app shell draws them. */
export const appOverlays = definePoint<AppOverlay>("shell.appOverlays", {
  keyOf: (overlay) => overlay.id,
});

/** The group of the pages you work on: Media, Edit, Sound. */
export const PAGE_GROUP_CREATE = "create";

/** The group of the pages that take the work out of the app: Export. */
export const PAGE_GROUP_DELIVER = "deliver";

/** The pages of the app, each with a tab. The app shell shows the active one. */
export const appPages = definePoint<AppPage>("shell.appPages", {
  keyOf: (page) => page.id,
});

/** Groups of tabs in the top bar. The app shell orders pages by them. */
export const appPageGroups = definePoint<AppPageGroup>("shell.appPageGroups", {
  keyOf: (group) => group.id,
});

/** Pages as their tabs show: one list per group that has any, each in order. */
export function groupPages(
  pages: readonly AppPage[],
  groups: readonly AppPageGroup[],
): AppPage[][] {
  const byOrder = (a: { order?: number }, b: { order?: number }) => (a.order ?? 0) - (b.order ?? 0);
  const groupOf = (page: AppPage) => page.group ?? PAGE_GROUP_CREATE;
  const ids = [...[...groups].sort(byOrder).map(({ id }) => id), ...pages.map(groupOf)];
  return [...new Set(ids)]
    .map((id) => pages.filter((page) => groupOf(page) === id).sort(byOrder))
    .filter((list) => list.length > 0);
}

/** Entries of the app's menu, behind the logo. The app shell groups them by `menu`. */
export const appMenuItems = definePoint<AppMenuItem>("shell.appMenuItems", {
  keyOf: (item) => item.id,
});

/** Keyboard shortcuts. The app shell's keybinding host reads them. */
export const keybindings = definePoint<Keybinding>("shell.keybindings", {
  keyOf: (binding) => binding.id,
});

const KEY_NAMES: Record<string, string> = {
  " ": "Space",
  delete: "Del",
  home: "Home",
  enter: "Enter",
  arrowleft: "←",
  arrowright: "→",
  arrowup: "↑",
  arrowdown: "↓",
};

/** How a shortcut reads in a menu or a tooltip: `Ctrl+Shift+S`. */
export function shortcutOf({ key, mod, shift, alt }: KeyShortcut): string {
  const parts = [
    mod && "Ctrl",
    alt && "Alt",
    shift && "Shift",
    KEY_NAMES[key] ?? key.toUpperCase(),
  ];
  return parts.filter(Boolean).join("+");
}

/**
 * The key pressed. Alt can make another sign of a letter (macOS, some layouts): then the physical
 * key says it.
 */
function pressedKey({ key, altKey, code = "" }: KeyPress): string {
  const pressed = key.toLowerCase();
  const letter = /^Key([A-Z])$/.exec(code)?.[1];
  return altKey && letter && !/^[a-z]$/.test(pressed) ? letter.toLowerCase() : pressed;
}

/** The binding (or anything else with a shortcut) a key press triggers, if any. Modifiers must match exactly. */
export function matchKeybinding<T extends KeyShortcut>(
  bindings: readonly T[],
  press: KeyPress,
): T | undefined {
  const key = pressedKey(press);
  const mod = press.ctrlKey || press.metaKey;
  return bindings.find(
    (binding) =>
      binding.key === key &&
      !!binding.mod === mod &&
      !!binding.shift === press.shiftKey &&
      !!binding.alt === !!press.altKey,
  );
}
