import type { LucideIcon } from "lucide-react";
import type { StoreApi } from "zustand";
import type { ActorId, KeyShortcut, Micros } from "@/core";
import type { KeyField, KeyOwner, KeyRef } from "@/modules/animation";
import type { ScreenBox } from "@/modules/timeline";
import type { MenuItem } from "@/ui";
import type { EasePresetId, KeyEase, Keyframe, KeyTrack, KeyValue } from "@/modules/project";

/** Whether the keyed paths of a row have keys: none, some, or one on the playhead's frame. */
export type KeyState = "off" | "animated" | "on-key";

/** A side of a key: `in` is the way into it, from the key before, and `out` the way on to the next. */
export type KeySide = "in" | "out";

/** The sides of a key `keyframe.easeKeys` eases: one of them, or both. */
export type KeySides = KeySide | "both";

/** What the panel's buttons, keys and menus do to the selected keys. The shell shows why one failed. */
export interface KeyActions {
  copy(): void;
  remove(): void;
  /** Flips the selection around its middle, reversing its curves. */
  reverse(): void;
  /** Gives the segments the selection means (`selectedSegments`) a preset curve. */
  ease(id: EasePresetId): void;
}

/** What the panel's buttons and keys do to the keys it lists. The shell shows why one failed. */
export interface PanelActions extends KeyActions {
  /** Adds a key at the playhead on the primary row, or on the first one when that isn't listed. */
  add(): void;
  /** Smooth handles on the selected keys, or off when they all have it. */
  smooth(): void;
  /** Eases the selected keys on a side, or on both (`keyframe.easeKeys`). */
  easeKeys(side: KeySides): void;
  paste(): void;
  selectAll(): void;
  fit(): void;
}

/** An action of the panel (`KEY_ACTIONS`): what its button, menu entry, tooltip and shortcut are made from. */
export interface KeyActionSpec {
  /** Unique id, `keyframe.<name>`: its keybinding's too. */
  id: string;
  label: string;
  /** The tooltip, without the shortcut, which is added from `shortcuts`. */
  hint: string;
  icon: LucideIcon;
  /** The first is the one shown. They work while the panel has the keyboard, or everywhere with `eases`. */
  shortcuts?: readonly KeyShortcut[];
  /** What must be there for its button to be on. */
  needs?: "selection" | "rows";
  /** The sides it eases: its shortcuts are keybindings of the app, which run `keyframe.easeKeys`. */
  eases?: KeySides;
  run(actions: PanelActions): void;
}

/** The keyframe module's API. */
export interface KeyframeApi {
  readonly view: StoreApi<KeyframeViewState>;
  /** What each actor copied. Never in history. */
  readonly clipboard: KeyframeClipboard;
}

/** One copied key: its path, its content-time distance from the earliest copied key, and its look. */
export interface CopiedKey {
  path: string;
  offset: Micros;
  value: KeyValue;
  /** The value of the key after it, which its curve was made for. Missing on a track's last key. */
  next?: KeyValue;
  ease?: KeyEase;
  smooth?: true;
}

/** What an actor copied. */
export interface CopiedKeys {
  keys: readonly CopiedKey[];
  /** When, on `performance.now()`'s clock: the newer of two clipboards is the one Ctrl+V pastes. */
  copiedAt?: number;
}

/** Per actor, so an agent's copy doesn't replace the user's. */
export interface KeyframeClipboard {
  get(actor: ActorId): CopiedKeys | undefined;
  set(actor: ActorId, copied: CopiedKeys): void;
}

/** How the keyframe panel looks, per kernel and never in history. */
export interface KeyframeViewState {
  mode: "normal" | "keys" | "curves";
  /** The view K goes back to. */
  last: "keys" | "curves";
  maximized: boolean;
  scope: "selected" | "all";
  /** Ids of the owners whose rows are folded. */
  folded: string[];
  selection: KeyRef[];
  /** `ownerId:path` of curves on show. */
  shown: string[];
  primary: string | null;
  /** The height the divider was dragged to; null until then. */
  panelHeight: number | null;
  /** The last click was in the panel. */
  focused: boolean;
  /** Draw the selected clip's position path on the canvas. */
  motionPath: boolean;
}

/** An owner of keys the panel lists (a clip, or anything else), with the fields that have keys. */
export interface PanelOwner {
  owner: KeyOwner;
  fields: readonly KeyField[];
}

/** Finds an owner of keys by id, in one project state: `animation.owner` with the state given. */
export type OwnerOf = (ownerId: string) => KeyOwner | undefined;

/** A key that is there: its owner, its track and the key. */
export interface FoundKey {
  owner: KeyOwner;
  track: KeyTrack;
  key: Keyframe;
}

/** What a drag of keys snaps to, in timeline time. */
export interface KeySnap {
  /** Times that pull a moving key: the playhead, clip ends, other keys. Empty with Ctrl held. */
  targets: readonly Micros[];
  /** One frame of the owner's composition; moved keys land on whole frames. */
  frame: Micros;
}

/** A stretch of timeline time. */
export interface KeySpan {
  start: Micros;
  end: Micros;
}

/** What the panel draws of the timeline: its scale and the time span of the pages around the view. */
export interface PanelWindow {
  pxPerSecond: number;
  from: Micros;
  to: Micros;
}

/** One key as the panel draws it: where it sits on the timeline, and whether its owner covers it. */
export interface WindowKey {
  key: Keyframe;
  time: Micros;
  /** False past the owner's ends. */
  inside: boolean;
}

/** A segment as a band draws it: its left key's place in the track, and its ends cut to the window. */
export interface WindowSpan {
  index: number;
  start: Micros;
  end: Micros;
}

/** A selected key as the move limits see it: its timeline time and its owner's span. */
export interface MovedKey {
  time: Micros;
  start: Micros;
  /** Just past the owner's last microsecond (`ownerEnd`). */
  end: Micros;
}

/** A diamond on screen, with the key it stands for. */
export interface KeyBox {
  ref: KeyRef;
  box: ScreenBox;
}

/** What a drag of keys needs. */
export interface KeyDragOptions {
  /** The press that starts the drag. */
  event: PointerEvent;
  /** The panel; diamonds are found in it once, at the start. */
  root: HTMLElement;
  pxPerSecond: number;
  /** The keys that move, with their limits. */
  keys: readonly { ref: KeyRef; moved: MovedKey }[];
  /** Snapping, asked at each move; `targets` is empty while Ctrl is held. */
  snap(ctrl: boolean): KeySnap;
  /** Called on release with the clamped delta (never 0). */
  onDrop(delta: Micros): void;
  /** Called on release when the pointer never left the press (a click, not a drag). */
  onClick?(): void;
}

/** What a rubber band needs. */
export interface BoxSelectOptions {
  event: PointerEvent;
  root: HTMLElement;
  /** Called on release with the box on screen. */
  onDone(box: ScreenBox): void;
}

/** What a right click offers: on selected keys, and on a row. */
export interface KeyMenus {
  /** Reverse keys, Copy, Delete and the presets, for the selected keys. */
  selection(): readonly MenuItem[];
  /** What the row does after its last key, and Remove animation. */
  row(owner: KeyOwner, field: KeyField): readonly MenuItem[];
}

/** What a stretch of the selected keys needs. Times are timeline times. */
export interface StretchOptions {
  event: PointerEvent;
  pxPerSecond: number;
  /** The end that stays. */
  anchor: Micros;
  /** The end the pointer holds. */
  grabbed: Micros;
  /** On each move with the factor; `undefined` when it ends or is cancelled. */
  onPreview(factor: number | undefined): void;
  /** On release, when the factor isn't 1. */
  onDrop(factor: number): void;
}
