import type { LucideIcon } from "lucide-react";
import type { KeyShortcut, Micros } from "@/core";
import type { KeyRef, KeySide } from "@/modules/animation";
import type { EasePresetId } from "@/modules/project";
import type { SideSwitch, SideSwitchId } from "./keyframe.graph.types";
import type { KeyJump, KeySides, ScreenPoint } from "./keyframe.types";

/** What the panel's buttons, keys and menus do to the selected keys. The shell shows why one failed. */
export interface KeyActions {
  /** Copies them, and deletes them once that worked. */
  cut(): void;
  copy(): void;
  /** Takes the picked handle off (nothing when it is off already), or deletes them with none picked. */
  remove(): void;
  /** Flips the selection around its middle, reversing its curves. */
  reverse(): void;
  /** Gives the segments the selection means a preset curve, and a picked last key too (`selectedCurves`). */
  ease(id: EasePresetId): void;
  /**
   * Turns something on these sides of the selected keys on, or off when they all have it (`switched`). Says
   * why when none can have it. A picked handle that goes with it is let go.
   */
  switchSides(what: SideSwitch, sides: readonly KeySide[]): void;
}

/** What the panel's buttons and keys do to the keys it lists. The shell shows why one failed. */
export interface PanelActions extends KeyActions {
  /** Adds a key at the playhead on the selected keys' row, else the primary one, else the first (`targetRow`). */
  add(): void;
  /**
   * Adds a key to the segment after `segment`, the motion staying, on the whole frame nearest to `at` (the
   * middle when left out) that is a frame or more from both its keys; a curve with points (`EaseKind.points`)
   * becomes keys instead. Selects the new keys. Says so, adding none, when there is
   * no room or the curve can't be cut.
   */
  addPoint(segment: KeyRef, at?: Micros): Promise<void>;
  /** Takes the playhead to the closest listed key that way. */
  jump(dir: KeyJump): void;
  /**
   * Takes the earliest selected key so many frames on (back when negative), and the rest as far, inside
   * their owners. Nothing where one would meet an unselected key. Again while held; one step when let go (`useNudge`).
   */
  nudge(frames: number): void;
  /**
   * Changes the values of the selected keys by so many steps of each one's field (down when negative), held
   * and saved as `nudge` is. Keys that aren't numbers stay; nothing in a view whose keys don't go
   * up and down.
   */
  nudgeValue(steps: number): void;
  /** Opens the popover of the selected keys, at a point or where they show (`editorPlace`). */
  edit(at?: ScreenPoint): void;
  /** Copies the selected keys `delta` away, or with the earliest at the playhead (brought into its owner), and selects the copies. */
  duplicate(delta?: Micros): void;
  /** Turns on Smooth on the selected keys, or off when they all have it. */
  smooth(): void;
  /** Eases the selected keys on a side, or on both (`keyframe.easeKeys`). */
  easeKeys(side: KeySides): void;
  paste(): void;
  /** Selects every key of the listed rows; in Curves, only those of the curves on show. */
  selectAll(): void;
  /**
   * Makes a row (`rowId`) the primary one. In Curves its curve takes the place of the last one's, so the
   * selected keys whose curve doesn't stay on show are let go, and the picked handle with them.
   */
  highlight(row: string): void;
  /** Keeps a row's curve on show in Curves, or no longer: then its selected keys are let go as in `highlight`. */
  pin(row: string): void;
  fit(): void;
}

/** What an action can need: keys selected, rows with keys, or any owner listed. */
export type KeyNeed = "selection" | "rows" | "listed";

interface KeyActionBase {
  /** Unique id, `keyframe.<name>`. A keybinding made from it adds the place of its shortcut. */
  id: string;
  label: string;
  /**
   * The first is the one shown. They work while the panel has the keyboard; with `eases` or `jumps`
   * they are keybindings of the app, which work while it is open or, to jump, always.
   */
  shortcuts?: readonly KeyShortcut[];
  /** A held shortcut runs it again. */
  repeats?: true;
  /** What must be there for its button to be on and its shortcut to do something. */
  needs?: KeyNeed;
  /** The sides it eases, for its keybindings (`keyframe.easeKeys`). */
  eases?: KeySides;
  /** The way it takes the playhead, for its keybindings (`preview.seek`). Its button shows only the icon. */
  jumps?: KeyJump;
  /** What it switches on which sides of the keys: the pictures of `SideTiles` show its shortcut. */
  switches?: { what: SideSwitchId; sides: readonly KeySide[] };
  /** The only view that has its button and its shortcuts; missing means both. */
  view?: "keys" | "curves";
  run(actions: PanelActions): void;
}

/** An action with a button or a menu entry. */
export interface ShownKeyAction extends KeyActionBase {
  /** The tooltip, without the name or the shortcut: the toolbar adds them. */
  hint: string;
  icon: LucideIcon;
  keyboardOnly?: never;
}

/** An action with neither, though a picture may do the same (`SideTiles`): only its shortcut runs it. */
interface KeyboardAction extends KeyActionBase {
  keyboardOnly: true;
}

/** An action of the panel (`KEY_ACTIONS`): what its button, menu entry, tooltip and shortcut are made from. */
export type KeyActionSpec = ShownKeyAction | KeyboardAction;
