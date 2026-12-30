// Types of what can be grabbed on the graph: the grips and their spots, a pull, and the edit it makes.
import type { Micros } from "@/core";
import type { KeyRef, SideHandle } from "@/modules/animation";
import type { KeyEase } from "@/modules/project";
import type { MenuItem, MenuPoint } from "@/ui";
import type { GraphState, ShownCurve } from "./keyframe.graph.types";
import type { PanelActions } from "./keyframe.actions.types";
import type { KeyframeApi, KeyMenus, KeySnap, MovedKey, ScreenPoint } from "./keyframe.types";

/** Everything a pull on the graph can change, before it is saved. */
export interface GraphEdit {
  /** The keys that move by `delta`; those with a new value are among them. */
  keys: readonly KeyRef[];
  delta: Micros;
  /** New values and new curves, by `refId`. */
  values: ReadonlyMap<string, number>;
  eases: ReadonlyMap<string, KeyEase>;
}

/** The graph as it is drawn and grabbed. Sizes are CSS px; the caller scales the context for the device. */
export interface GripScene {
  curves: readonly ShownCurve[];
  pxPerSecond: number;
  scrollLeft: number;
  width: number;
  height: number;
  /** `refId` of the selected keys. */
  selection: ReadonlySet<string>;
  /** Ids of the picked handle's spot and of the one under the pointer. */
  picked?: string;
  hovered?: string;
}

/** A place on the graph that can be grabbed, in px of the plane. */
export interface Spot {
  /** Which spot it is, the same each time the spots are made: `refId`, and a handle's side. */
  id: string;
  x: number;
  y: number;
}

/** A key in view, and the curve it is on. One that shows at two heights has two, with the same `id`. */
export interface KeySpot extends Spot {
  ref: KeyRef;
  curve: ShownCurve;
  /** The key's place in its track. */
  index: number;
  /** How high the key's other diamond is, for the line between the two: on the first of them. */
  other?: number;
}

/** The part of a curve between two keys. */
export interface LineSpot extends Spot {
  /** The keys at its two ends, the left one first. */
  refs: readonly [KeyRef, KeyRef];
  curve: ShownCurve;
  /** The left key's place in its track. */
  index: number;
  /** The `keyMoments` of its curve in view, found once for all its lines. */
  moments: readonly Micros[];
}

/** A handle of a selected key, and what pulling it needs. */
export interface HandleSpot extends Omit<KeySpot, "other"> {
  /** The handle's side of the key, as its curve is now. */
  at: SideHandle;
  /** Where its key sits, in px. */
  anchor: { x: number; y: number };
  /** It is off: only a dot shows, to pull it out by. */
  off: boolean;
}

/** A knob on the part after a key: the one point that shapes its curve (`EaseKind.knob`). */
export type KnobSpot = Omit<KeySpot, "other">;

/** The corner of a curve that waits and then jumps, on one of its two levels. */
export interface CornerSpot extends KnobSpot {
  /** The place in the track of the key whose value the level has: `index` or the next one. */
  level: number;
}

/** How far a grip is pulled from its press, in px, and what holds or draws it. */
export interface GripMove {
  /** Where the press was, in px of the plane. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  shift: boolean;
  /** What the selected keys snap to now: no targets while Ctrl is held. */
  snap: KeySnap;
}

/** What a press needs to change the selection. */
export type GripPanel = Pick<KeyframeApi, "view">;

/** Where a double click is: on screen, and its timeline time. */
export interface OpenPoint extends ScreenPoint {
  time: Micros;
}

/**
 * One kind of thing to grab. One file each in `ui/grips/`; `GRIPS` lists them in the order they win
 * a press.
 */
export interface Grip<S extends Spot = Spot> {
  id: "handle" | "corner" | "knob" | "key" | "line";
  spots(scene: GripScene): readonly S[];
  /** How far from the press it is, in px; the distance to the spot when missing. */
  distance?(spot: S, x: number, y: number, scene: GripScene): number;
  /** How far a press still takes it, in px. */
  reach: number;
  /**
   * Whether the spot's own drawing is under the point: of those the last one, on top, wins over a
   * nearer one.
   */
  covers?(spot: S, x: number, y: number): boolean;
  /** A grip that takes a press nearer to one of its spots, though it comes later in `GRIPS`. */
  yieldsTo?: Grip;
  /**
   * What pressing it selects and highlights, before any drag. False when the press ends there, with
   * nothing to pull.
   */
  press(spot: S, panel: GripPanel, additive: boolean): boolean;
  /** What letting go without a pull does. */
  click?(spot: S, panel: GripPanel): void;
  /** What a pull gives, on the scene of the press; undefined for nothing. */
  pull(spot: S, scene: GripScene, move: GripMove): GraphEdit | undefined;
  /** What the readout says while it is pulled: where the grip is once `edit` is saved. */
  says(spot: S, edit: GraphEdit): string | undefined;
  /** Its entries for a right click at `at`, after its press. */
  menu?(spot: S, menus: KeyMenus, at: MenuPoint): readonly MenuItem[];
  /** What a double click does, after its two presses. */
  open?(spot: S, actions: PanelActions, at: OpenPoint): void;
}

/** A grip, the spot of it that was pressed and where. A spot only goes back to the grip it came from. */
export interface Grabbed {
  grip: Grip;
  spot: Spot;
  /** The press, in px of the plane. */
  x: number;
  y: number;
}

/** A selected key that a pull moves: where it starts, the limits of its time, and its curve. */
export interface CurveDragKey {
  ref: KeyRef;
  moved: MovedKey;
  curve: ShownCurve;
  /** Where it sits in value (`graphNumber`). */
  value: number;
}

/** The label next to the pointer during a drag (`CurveReadout`). */
export interface ReadoutHandle {
  show(text: string, at: MenuPoint): void;
  hide(): void;
}

/** Shows an edit on the graph before it is saved; without one it shows the project again. */
export type ShowEdit = (edit: GraphEdit | undefined) => void;

/** The name on the picked part of a curve (`CurveTag`). */
export interface TagHandle {
  /**
   * Puts it on its line in this scene; hidden where it has no place. While an `edit` shows it stays where
   * it is if the edit shapes its curve by the numbers beside the name, and hides for any other.
   */
  place(scene: GripScene, edit: GraphEdit | undefined): void;
}

/** The numbers beside the name (`CurveNumbers`). */
export interface NumbersHandle {
  /** Writes the numbers of a curve that isn't saved yet; without one, the saved ones again. */
  show(ease: KeyEase | undefined): void;
}

/** What a drag of a grip needs. */
export interface GripDragOptions extends Grabbed {
  event: PointerEvent;
  /** The scene of the press, with what the press selected. */
  scene: GripScene;
  panel: GripPanel;
  /** Where the preview shows. */
  state: { current: GraphState };
  redraw(): void;
  /** Says where the drag is, for as long as the preview shows. */
  readout: { readonly current: ReadoutHandle | null };
  /** Snapping, asked at each move; `targets` is empty while Ctrl is held. */
  snap(ctrl: boolean): KeySnap;
  /** On release, with what the last move gave. */
  save(edit: GraphEdit): Promise<void>;
}
