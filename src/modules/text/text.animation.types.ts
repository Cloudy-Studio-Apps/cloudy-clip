/** Text animations: what a clip stores of them, and the shapes their timing works with. */
import type { Micros, PlaceOrder } from "@/core";
import type { DrawEnv, PictureDefinition } from "@/modules/element";
import type { EdgeChannel, KeyEase, LoopChannel, MotionSpan, Vec2 } from "@/modules/project";
import type { TextProps } from "./text.types";

/** What moves as one piece: a letter as a reader sees it, a word, a line, or the whole text. */
export type TextUnit = "letter" | "word" | "line" | "all";

/** Which piece goes first. */
export type TextOrder = PlaceOrder;

/** When an animation plays: as the clip starts, as it ends, or all along. */
export type TextWhen = "start" | "end" | "loop";

/**
 * A value an animation moves. `x`, `y` and `spread` (extra room between letters) are in font sizes and
 * `rotation` in degrees, all added; `scale` and `opacity` multiply.
 */
export type TextField = "x" | "y" | "scale" | "rotation" | "opacity" | "spread";

/** One value a start or an end moves: `away` is where a piece comes from, or goes to. */
export type TextChannel = EdgeChannel<TextField>;

/** One value a loop moves through a turn. */
export type TextLoopChannel = LoopChannel<TextField>;

/** What the animations of a text have in common. */
export interface TextAnimationBase {
  /** Unique in its clip; the same on clips it was added to together. */
  id: string;
  /** The preset it was made from, for its name. */
  preset: string;
  /** Kept, but not played. */
  off?: true;
  by: TextUnit;
  order: TextOrder;
  /** How much the pieces play at once: 0 one at a time, 1 all together. */
  overlap: number;
  /** Start, end: how long all the pieces take. Loop: one turn. */
  duration: Micros;
  /**
   * Start: the wait before it. End: how long before the clip's end it is over. Loop: how late its turns
   * run; a split moves it back, under 0 too, so the right half goes on where it was.
   */
  delay: Micros;
  /** The point a piece grows and turns about, as shares of the piece from its center. Missing means the center. */
  pivot?: Vec2;
}

/** Time a split cut off before the clip's start and after its end. */
export interface TextCut {
  before: Micros;
  after: Micros;
}

/** How the pieces of a text come in, or go. */
export interface TextEdgeAnimation extends TextAnimationBase {
  when: "start" | "end";
  channels: TextChannel[];
  /** The curve of each piece, never a `value` one. */
  ease: KeyEase;
  /** A piece shows only inside its line, and `y` is in heights of the line's band. */
  reveal?: true;
  /** A typing cursor stands after the last piece that is in. */
  cursor?: true;
  /** What a split cut off, its wait included. Missing means nothing. */
  cut?: TextCut;
}

/** How the pieces of a text keep moving. */
export interface TextLoopAnimation extends TextAnimationBase {
  when: "loop";
  channels: TextLoopChannel[];
  /** Stillness between turns. Missing means none. */
  rest?: Micros;
}

/** One entry of a text's `animations`. */
export type TextAnimation = TextEdgeAnimation | TextLoopAnimation;

/** A unit found in some words. */
export interface UnitPart {
  text: string;
  /** Where it starts in the words, in UTF-16 units. */
  from: number;
}

/** What a unit is: an entry of `UNITS`. */
export interface UnitKind {
  /** How deep its movement nests, from 0, the whole text. */
  depth: number;
  /** Its parts in words as they are drawn, in reading order; those with nothing to see are left out. */
  parts(words: string): UnitPart[];
}

/** A clip being split. */
export interface SplitCut {
  /** How long the whole clip is. */
  duration: Micros;
  /** Where it is cut, from its start. */
  at: Micros;
}

/** A moment of a piece. */
export interface PieceTime {
  /** From the clip's start. */
  t: Micros;
  /** When its animation plays (`animationSpans`). */
  span: MotionSpan;
  /** How many places the order has, and which one is the piece's (`piecePlaces`). */
  places: number;
  place: number;
}

/** What a time to play at does: an entry of `MOMENTS`. */
export interface Moment<
  A extends TextAnimation = TextAnimation,
  C extends TextChannel | TextLoopChannel = TextChannel | TextLoopChannel,
> {
  /** The end of the clip it takes room from, as `cut` names them, or null when it takes none. */
  side: keyof TextCut | null;
  /** When it plays, from the clip's start, with `fit` applied to its times. */
  span(animation: A, duration: Micros, fit: (time: Micros) => Micros): MotionSpan;
  /** From when to when it has a say, its wait included, given when it plays. */
  stay(animation: A, span: MotionSpan, duration: Micros): MotionSpan;
  /** What a half whose time meets its stay keeps of it, given when it plays in the whole clip. */
  left(animation: A, cut: SplitCut & { span: MotionSpan }): A;
  right(animation: A, cut: SplitCut & { span: MotionSpan }): A;
  /** What a channel gives for a piece `t` after the clip's start. */
  value(animation: A, channel: C, piece: PieceTime): number;
}

/** A part of a line that moves by itself. `x` is its left edge and `y` its middle, from the box center. */
export interface TextPiece {
  text: string;
  line: number;
  /** Where it starts in its line, in UTF-16 units. */
  from: number;
  x: number;
  y: number;
  width: number;
  /** Its letters among those of its line, counted from the left as they are drawn. */
  letters: { from: number; count: number };
  /** Cut from inside words read from the right, so its signs go the way they go there. */
  fromRight?: true;
  /** Arabic letters come before it, so its numbers go as Arabic ones do. */
  afterArabic?: true;
}

/** One unit's movement: lengths in px, rotation in degrees, about a point from the box center. */
export interface UnitMove {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  about: Vec2;
  /** How deep its unit nests, from 0, the whole text. */
  depth: number;
}

/** What the animations make of a piece: its moves from the outermost unit to the letter, and the bands it shows in. */
export interface PiecePose {
  moves: readonly UnitMove[];
  opacity: number;
  /** How much of it there is for the box behind: its opacity, by the share of it that is revealed. */
  arrived: number;
  /** Missing while nothing cuts it. Each goes along with the moves of the units outside its own, of `depth`. */
  bands?: readonly { top: number; bottom: number; depth: number }[];
}

/** Draws texts, keeping what it laid out: one per kernel. */
export interface TextDrawer {
  /** Draws a text at a moment of its clip. With `env.still`, or with nothing to play, as it rests. */
  draw(ctx: CanvasRenderingContext2D, props: TextProps, env: DrawEnv): void;
  /** How far past its box a text can paint while it plays, in output px. */
  overflow: NonNullable<PictureDefinition<TextProps>["overflow"]>;
}

declare module "@/modules/element" {
  interface CustomProps {
    /** `prop.custom("text-animations", {})`: how a text comes in, goes and keeps moving. */
    "text-animations": Record<string, never>;
  }
  interface CustomValues {
    "text-animations": TextAnimation[];
  }
}
