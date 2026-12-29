import type { LucideIcon } from "lucide-react";
import type { KeyShortcut } from "@/core";
import type { EasePresetId } from "@/modules/project";
import type { KeySides } from "./keyframe.types";

/** What the panel's buttons, keys and menus do to the selected keys. The shell shows why one failed. */
export interface KeyActions {
  copy(): void;
  remove(): void;
  /** Flips the selection around its middle, reversing its curves. */
  reverse(): void;
  /** Gives the segments the selection means a preset curve, and a picked last key too (`selectedCurves`). */
  ease(id: EasePresetId): void;
}

/** What the panel's buttons and keys do to the keys it lists. The shell shows why one failed. */
export interface PanelActions extends KeyActions {
  /** Adds a key at the playhead on the primary row, or on the first one when that isn't listed. */
  add(): void;
  /** Turns on Smooth on the selected keys, or off when they all have it. */
  smooth(): void;
  /** Eases the selected keys on a side, or on both (`keyframe.easeKeys`). */
  easeKeys(side: KeySides): void;
  paste(): void;
  selectAll(): void;
  fit(): void;
}

/** An action of the panel (`KEY_ACTIONS`): what its button, menu entry, tooltip and shortcut are made from. */
export interface KeyActionSpec {
  /** Unique id, `keyframe.<name>`. A keybinding made from it adds the place of its shortcut. */
  id: string;
  label: string;
  /** The tooltip, without the name or the shortcut: the toolbar adds them. */
  hint: string;
  icon: LucideIcon;
  /** The first is the one shown. They work while the panel has the keyboard; with `eases`, while it is open. */
  shortcuts?: readonly KeyShortcut[];
  /** What must be there for its button to be on. */
  /** `rows` are rows with keys; `listed`, any owner the panel lists. */
  needs?: "selection" | "rows" | "listed";
  /** The sides it eases: its shortcuts are keybindings of the app, which run `keyframe.easeKeys`. */
  eases?: KeySides;
  run(actions: PanelActions): void;
}
