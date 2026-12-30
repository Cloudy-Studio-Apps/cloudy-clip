// Types of the two sides of a key, and of what keeps them in line.
import type { KeyEase, SegmentHandles } from "@/modules/project";

/** A side of a key: `in` is the way into it, from the key before, and `out` the way on to the next. */
export type KeySide = "in" | "out";

/** A curve with two handles. */
export type Handled = Extract<KeyEase, { kind: "bezier" | "value" }>;

/** One side of a key: its segment, its handle and how fast the value moves there. */
export interface SideHandle {
  side: KeySide;
  /** Index of the key whose ease holds this handle: the key itself for `out`, the one before for `in`. */
  left: number;
  /**
   * How long the segment takes, in seconds of the timeline, at the pace of its owner's clock at the key
   * (its length there, unless a speed ramp changes the pace on the way), and how much its value changes.
   */
  seconds: number;
  change: number;
  /** The segment's curve; undefined is linear. */
  ease?: KeyEase;
  /** Both handles of the segment; undefined for a curve without them (hold, named, spring, steps, parts). */
  handles?: SegmentHandles;
  /** How far this side's handle reaches into the segment, 0 to 1. */
  reach: number;
  /** Units per second at the key; always finite. */
  speed: number;
}

/** What settling the smooth keys of an edit leaves alone (`settleSmooth`), by key id. */
export interface SettleOptions {
  /** Keys that keep their `smooth` and their handles whatever the edit does. */
  named?: ReadonlySet<string>;
  /** Keys whose curve the edit sets, which is stored as it is. */
  given?: ReadonlySet<string>;
}
