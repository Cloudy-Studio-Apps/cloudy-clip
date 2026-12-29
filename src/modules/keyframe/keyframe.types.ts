import type { Ref } from "react";
import type { StoreApi } from "zustand";
import type { ActorId, Micros, TimelineScopeName } from "@/core";
import type { AnimationApi, KeyField, KeyOwner, KeyRef } from "@/modules/animation";
import type { ScreenBox } from "@/modules/timeline";
import type { MenuItem, MenuPoint } from "@/ui";
import type {
  CompositionId,
  KeyEase,
  Keyframe,
  KeyTrack,
  KeyValue,
  ProjectState,
} from "@/modules/project";

/** Whether the keyed paths of a row have keys: none, some, or one on the playhead's frame. */
export type KeyState = "off" | "animated" | "on-key";

/** A side of a key: `in` is the way into it, from the key before, and `out` the way on to the next. */
export type KeySide = "in" | "out";

/** The sides of a key `keyframe.easeKeys` eases: one of them, or both. */
export type KeySides = KeySide | "both";

/** The way to the next key or the one before. */
export type KeyJump = "prev" | "next";

/** The shape of one half of a key's diamond: how the value comes in or goes on. */
export type SideShape = "straight" | "eased" | "hold";

/** A key's two halves: the left one is how the value arrives, the right one how it leaves. */
export interface KeyShapes {
  in: SideShape;
  out: SideShape;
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
  /** What its field takes: it goes only on a field of the same kind. */
  blend: KeyTrack["blend"];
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

/** A place on screen, in client px. */
export interface ScreenPoint {
  x: number;
  y: number;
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
  /** Where the popover that edits the selected keys is open, on screen; null while it is closed. */
  editing: ScreenPoint | null;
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

/** An owner of keys the panel lists (a clip, or anything else), with the fields that have keys, if any. */
export interface PanelOwner {
  owner: KeyOwner;
  fields: readonly KeyField[];
}

/** What the panel's list is made from. */
export interface ListedOwnersInput {
  state: ProjectState;
  animation: AnimationApi;
  scope: KeyframeViewState["scope"];
  /** The selected clips' ids. */
  selection: readonly string[];
  /** The open composition. */
  open: CompositionId | undefined;
  timelineScope: TimelineScopeName;
}

/** One submenu of the Add menu: a section and its fields. */
export interface AddSection {
  section: string;
  fields: KeyField[];
}

/** Finds an owner of keys by id, in one project state: `animation.owner` with the state given. */
export type OwnerOf = (ownerId: string) => KeyOwner | undefined;

/** A key that is there: its owner, its track and the key. */
export interface FoundKey {
  ref: KeyRef;
  owner: KeyOwner;
  track: KeyTrack;
  key: Keyframe;
}

/** What a drag of keys snaps to, in timeline time. */
export interface KeySnap {
  /** Times that pull a moving key: the playhead, clip ends, other keys. Empty with Ctrl held. */
  targets: readonly Micros[];
  /** Frame rate of the owner's composition; moved keys land on its frames. */
  fps: number;
}

/** A stretch of timeline time. */
export interface KeySpan {
  start: Micros;
  end: Micros;
}

/** Where a looping track plays again: each repeated key's time, or a stretch too dense for them. */
export interface Repeats {
  times: Micros[];
  lines: KeySpan[];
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
  /** Its place in the track. */
  index: number;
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
  /** Drags copies: the diamonds stay where they are. */
  copies: boolean;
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
  /** The actions on the selected keys (`KEY_ACTIONS`) and the presets. `at` is the click. */
  selection(at: MenuPoint): readonly MenuItem[];
  /** Paste keys here, what the row does outside its keys, and Remove animation. */
  row(owner: KeyOwner, field: KeyField): readonly MenuItem[];
}

/** The keys the popover edits, as they were when it opened. */
export interface EditorState {
  keys: KeyRef[];
  /** The earliest key's owner: its name shows, and a typed time lands on its frames. */
  owner: KeyOwner;
  /** The earliest key's timeline time. */
  time: Micros;
  /** Undefined when the keys' values differ. */
  value: KeyValue | undefined;
  /** Undefined with keys of several paths or kinds: they have no value in common to edit. */
  field: KeyField | undefined;
  /** The curve of the segments the strip would change, linear when they have none; undefined when they differ. */
  ease: KeyEase | undefined;
  /** The keys a new curve goes to (`selectedCurves`). */
  curveKeys: KeyRef[];
}

/** What the popover holds. `value` and `ease` are undefined while the keys differ. */
export interface EditorForm {
  /** As typed. */
  time: string;
  value: KeyValue | undefined;
  ease: KeyEase | undefined;
  /** The text that can't be read, by its box (`time`, `value`, a curve's number). Nothing is saved with any. */
  unread: Readonly<Record<string, string>>;
}

/** What `keyframe.change` takes. */
export interface KeyChange {
  keys: KeyRef[];
  delta?: Micros;
  value?: KeyValue;
  ease?: KeyEase;
  easeKeys?: KeyRef[];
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

/** What a cell of a value takes. It knows neither the playhead nor commands: its owner does. */
export interface ValueCellProps<F extends KeyField = KeyField> {
  field: F;
  /** Undefined when the values it is for differ: the cell is empty, and can still be edited. */
  value: KeyValue | undefined;
  /** An edit begins: a drag, or a box, picker or menu that opens. */
  onStart?(): void;
  /** Each step of a drag, before it is saved. */
  onLive?(value: KeyValue): void;
  /** A finished edit that changed the value. */
  onCommit(value: KeyValue): void;
  /** A drag was dropped: what `onLive` drew goes. */
  onCancel?(): void;
  disabled?: boolean;
  /** To show other values with no render, as the playhead moves. */
  ref?: Ref<ValueCellHandle>;
}

/** Writes a value into a cell, straight in the DOM. */
export interface ValueCellHandle {
  show(value: KeyValue | undefined): void;
}

/** What a cell shows, for its own drags. */
export interface CellShown {
  /** The last value its owner gave. */
  read(): KeyValue | undefined;
  /** Paints a dragged value, over what its owner gives, until `release`. */
  hold(value: KeyValue): void;
  release(): void;
}

/** Edits one field's value at the playhead. */
export interface ValueEdit {
  /** Pauses playback, so the value lands on the frame shown. */
  start(): void;
  live(value: KeyValue): void;
  commit(value: KeyValue): void;
  cancel(): void;
}
