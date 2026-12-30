import type { z } from "zod";
import type { Micros } from "@/core";
import type { KeyEase, KeyValue } from "../../project.types";

/** The schema of a curve. Its `kind` tells it from the others, so `keyEase` can pick it. */
export type EaseSchema<E extends KeyEase = KeyEase> = z.ZodType<E> & z.core.$ZodTypeDiscriminable;

/** A segment's two handles: `x` in time (0 to 1), `v` in the value's own units from its key. */
export interface SegmentHandles {
  out: { x: number; v: number };
  in: { x: number; v: number };
}

/** A place where a curve can be split into keys, and the curve from it to the next one. */
export interface EasePoint {
  /** How much of the time has passed, 0 to 1. */
  u: number;
  /** How far along the way the value is. It can pass 1. */
  p: number;
  ease: KeyEase;
}

/** An `EasePoint` on a track: its value there, and `past`, how far the curve is over the track's range. */
export interface PlacedPoint extends Pick<EasePoint, "ease"> {
  t: Micros;
  value: KeyValue;
  past: number;
}

/** One number of a curve: its name, and the range and the step it is edited in. */
export interface EaseParam {
  label: string;
  min: number;
  max: number;
  step: number;
  /**
   * What a curve without this number has. It is never stored with it, so a curve is written
   * one way.
   */
  missing?: number;
}

/** What a kind of curve can do. One file per kind, all of them in `EASE_KINDS`. */
export interface EaseKind<E extends KeyEase> {
  schema: EaseSchema<E>;
  /**
   * Its numbers with the ranges to edit them in; none for a kind without numbers, or with ones in the
   * value's units or in parts. The schema decides what is allowed: a `bezier` that was cut may hold an `x` past its range.
   */
  params: Readonly<Record<string, EaseParam>>;
  /** How far along the way it is at `u` (0 to 1). */
  progress(ease: E, u: number): number;
  /**
   * The curve of each half when a key is added at `u`. `change` is the segment's on a number
   * track, undefined on any other.
   */
  split(ease: E, u: number, change: number | undefined): readonly [KeyEase, KeyEase];
  /** It can't be cut: both halves take it whole, so a key added inside it changes the motion. */
  uncuttable?: true;
  /**
   * The same motion, or close to it, as keys: the start (`u` 0), whose curve the left key takes, then
   * each key to add, in order, inside 0 to 1.
   */
  points?(ease: E): readonly EasePoint[];
  /** The same segment played backwards. */
  mirror(ease: E): E;
  /** The number at `u` between two values, when it isn't just the progress between them. */
  valueAt?(ease: E, u: number, from: number, to: number): number;
  /** The curve for values `k` times as large, when it holds numbers in their units. */
  scale?(ease: E, k: number): E;
  /**
   * The curve for a segment that changes by `to` instead of `from`, for a kind measured by that
   * change. A tall one keeps its size in the value's units, the difference added evenly.
   */
  refit?(ease: E, from: number, to: number): KeyEase;
  /** Where it jumps or turns a corner between its ends (0 to 1, in order). */
  jumps?(ease: E): readonly number[];
  /**
   * For a curve that waits at one value and then at the other: the part of the time (0 to 1) at which
   * it jumps, and the curve that jumps at another.
   */
  corner?: { at(ease: E): number; to(at: number): KeyEase };
  /** Every curve of this kind goes by its preset's name, whatever its numbers. */
  family?: true;
  /** The one point on the graph that shapes it: a share of the time, and how far along the way it is. */
  knob?: {
    /** Undefined for a curve too plain to have it: only its numbers change it. */
    at(ease: E): { u: number; p: number } | undefined;
    /**
     * The curve with that point brought near `to`, in the ranges and steps of `params`. `p` missing: the
     * height means nothing here, only the time counts.
     */
    pull(ease: E, to: { u: number; p?: number }): E;
  };
  /** The value can leave and come back between two equal keys. */
  movesBetweenEqualKeys?: true;
}
