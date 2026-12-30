import type { GraphEdit } from "./keyframe.grips.types";
import type { StoreApi } from "zustand";
import type { ActorId, Micros, TimelineScopeName } from "@/core";
import type { AnimationApi, KeyField, KeyOwner, KeyRef, KeySide } from "@/modules/animation";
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
import type { GraphView, ValueZoom } from "./keyframe.graph.types";

/** Whether the keyed paths of a row have keys: none, some, or one on the playhead's frame. */
export type KeyState = "off" | "animated" | "on-key";

/** The sides of a key `keyframe.easeKeys` eases: one of them, or both. */
export type KeySides = KeySide | "both";

/** The way to the next key or the one before. */
export type KeyJump = "prev" | "next";

/** A handle, by its key and side. */
export interface PickedHandle {
  key: KeyRef;
  side: KeySide;
}

/** The shape of one half of a key's diamond: how the value comes in or goes on. */
export type SideShape = "straight" | "eased" | "hold";

/** A key's two halves: the left one is how the value arrives, the right one how it leaves. */
export interface KeyShapes {
  in: SideShape;
  out: SideShape;
}

/** A curve offered between two keys. An addon declares one with `defineEasePreset`. */
export interface CurvePreset {
  id: string;
  label: string;
  ease: KeyEase;
  /** Tooltip, where the name doesn't say enough. */
  hint?: string;
}

/** A curve of the list, and where it comes from. */
export interface ListedCurve extends CurvePreset {
  source: "builtin" | "addon" | "saved";
}

/** What `CurvePicker` takes. */
export interface CurvePickerProps {
  /** The curve that is marked; none without it. */
  current?: KeyEase;
  onPick(curve: ListedCurve): void;
  /** Ids of the curves that show before all are asked for; the current one shows with them. */
  first: readonly string[];
}

/** A curve the user saved, as it is kept. */
export type SavedCurve = Pick<CurvePreset, "id" | "label" | "ease">;

/** The saved curves' store. */
export interface SavedCurves {
  curves: readonly SavedCurve[];
}

/** Every curve a key can take: built-in, addons' and the user's own. */
export interface CurveList {
  /** Built-in, addon, saved; the same array until one changes. */
  list(): readonly ListedCurve[];
  subscribe(listener: () => void): () => void;
  /** The curve with this id. */
  ease(id: string): KeyEase | undefined;
  /**
   * What a curve is called: the first that matches exactly, else the built-in of its family (any spring
   * is Spring). No curve is Linear; undefined is a curve of one's own.
   */
  nameOf(ease: KeyEase | undefined): ListedCurve | undefined;
  /** Saves a curve under a free name. Throws for a blank name or a `value` curve. */
  save(label: string, ease: KeyEase): ListedCurve;
  /** Renames a saved curve, by the same rules about names. */
  rename(id: string, label: string): void;
  /** Removes a saved curve. Keys that use it keep their shape. */
  remove(id: string): void;
  /** Puts a curve removed in this session back, with its id, where it was among the saved ones. */
  restore(curve: ListedCurve): void;
}

/** The keyframe module's API. */
export interface KeyframeApi {
  /** Every curve a key can take, and the user's saved ones. */
  readonly curves: CurveList;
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
  /** The keys a nudge is held on, and what it shows of them that isn't saved yet; null with none held. */
  nudged: { keys: readonly KeyRef[]; edit: GraphEdit } | null;
  /** Where the popover that edits the selected keys is open, on screen; null while it is closed. */
  editing: ScreenPoint | null;
  /** The handle picked on the graph, which Delete takes off; null with none. */
  handle: PickedHandle | null;
  /**
   * Rows (`rowId`) whose curve stays on show next to the primary one's. One that is gone just isn't
   * drawn.
   */
  pinned: string[];
  /** The highlighted row (`rowId`), whose curve shows. */
  primary: string | null;
  /** What the graph draws of its curves (`GRAPH_VIEWS`). */
  graph: GraphView["id"];
  /** How the graph's values are zoomed and moved. It stays until Fit values or the other view. */
  valueZoom: ValueZoom;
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

/** Where a looping track plays again: the stretch of each repeated side, and its keys' times. */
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
  /** The owner's last microsecond: a moved key stops here. */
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
  /** In Curves the pictures of the keys' sides (`SideTiles`), then the actions on the selected keys
   * (`KEY_ACTIONS`) and the curves. `at` is the click. */
  selection(at: MenuPoint): readonly MenuItem[];
  /** The curves as pictures, for the segments the selection means (`CurveTiles`). */
  curves(): readonly MenuItem[];
  /** Taking the picked handle off, disabled when it is `off` already. */
  handle(off: boolean): readonly MenuItem[];
  /** Paste keys here, what the row does outside its keys, and Remove animation. */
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
  /** The keys it stretches, with their limits. */
  keys: readonly MovedKey[];
  /** On each move with the factor; `undefined` when it ends or is cancelled. */
  onPreview(factor: number | undefined): void;
  /** On release, when the factor isn't 1. */
  onDrop(factor: number): void;
}

/** The segments the selection means, by their left keys, and the preset they share (`usePickedCurve`). */
export interface PickedCurve {
  segments: readonly KeyRef[];
  /** A curve's id, `"custom"` when it is none of them, null when they differ or there are none. */
  preset: string | null;
  /** The curve all the segments share (without one of its own, linear); undefined with none or when they differ. */
  ease?: KeyEase;
}
