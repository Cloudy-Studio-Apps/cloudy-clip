/** What drawing a text works with, inside this module. */
import type { Vec2 } from "@/modules/project";
import type { PiecePose, TextPiece, TextUnit, UnitMove } from "./text.animation.types";
import type { TextLayout } from "./text.types";

/** A canvas transform: `a` to `f`, as `ctx.setTransform` takes them. */
export type Matrix = readonly [number, number, number, number, number, number];

/** One letter, word, line or text that moves as a whole. Px from the box center. */
export interface PlacedUnit {
  center: Vec2;
  width: number;
  height: number;
  /** The point it grows and turns about. */
  about: Vec2;
  /** How many letters away it is from where extra room between letters starts. */
  spread: number;
}

/** An animation's order over the units of its group. */
export interface Mover {
  /** Its index in the list of what plays. */
  index: number;
  places: number;
  /** The place of each unit. */
  placeOf: readonly number[];
}

/** The animations that move the same units about the same point, so they join into one move. */
export interface UnitGroup {
  by: TextUnit;
  units: readonly PlacedUnit[];
  /** The unit each piece is in. */
  unitOf: readonly number[];
  movers: Mover[];
}

/** A text in pieces, with all of its animations that time doesn't change. */
export interface PiecePlan {
  layout: TextLayout;
  size: number;
  /** In reading order, line by line. */
  pieces: readonly TextPiece[];
  /** Where each piece starts and ends in its line, in UTF-16 units. */
  spots: readonly { from: number; to: number }[];
  /** From the outermost unit to the letter. */
  groups: readonly UnitGroup[];
  /** The band of each line, which cuts its pieces while they are revealed. */
  bands: readonly { top: number; bottom: number }[];
  /** Whether pieces at rest are drawn as one: never with one that moves by letter, whose letters stay apart. */
  joins: boolean;
}

/** What the animations of a group make of one unit. */
export interface UnitPose {
  /** Missing while it stands still. */
  move?: UnitMove;
  opacity: number;
  /** Cut to the band of its line. */
  cut: boolean;
}

/** Where the typing cursor stands: past a piece that is in, or in the place of one that isn't yet. */
export interface CursorPlace {
  piece: TextPiece;
  after: boolean;
}

/** A text at a moment: its pieces, what became of each, and the cursor when it shows. */
export interface PieceFrame {
  plan: PiecePlan;
  poses: ReadonlyMap<TextPiece, PiecePose>;
  cursor?: CursorPlace;
}

/** Words to paint with their left edge at `x` and their middle at `y`. */
export type PaintedWords = Pick<TextPiece, "text" | "x" | "y">;

/** Words with where they moved to, ready to paint. */
export interface DrawnWords extends PaintedWords {
  width: number;
  matrix: Matrix;
  opacity: number;
  band?: PiecePose["band"];
}

/** A shadow in canvas px. */
export interface CastShadow {
  color: string;
  blur: number;
  x: number;
  y: number;
}

/** How the words of a text are painted, worked out once for all its lines. */
export interface LinePaint {
  /** The canvas spaces letters by itself. */
  native: boolean;
  font: string;
  size: number;
  letterSpacing: number;
  /** Missing without one. */
  shadow?: CastShadow;
  outline?: { color: string; width: number };
  fill: { style: string | CanvasGradient; opacity: number };
}

/** An empty canvas of at least this size, in px; undefined where none can be made. */
export type Scratch = (width: number, height: number) => CanvasRenderingContext2D | undefined;

/** Keeps the last things made, by a key of all they are made from. */
export type Kept<T> = (key: string, make: () => T) => T;
