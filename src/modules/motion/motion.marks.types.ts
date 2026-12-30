import type { Micros } from "@/core";
import type { ClipPlacement, Vec2 } from "@/modules/project";
import type { DragEdge } from "@/modules/timeline";

/** How far from its own edge of the clip an In or Out begins (its wait) and ends (its line); under 0 it was cut off. */
export interface EdgeDepth {
  wait: Micros;
  line: Micros;
}

/** What In and Out mirror on a clip's marks. */
export interface EdgeSide {
  other: DragEdge;
  /** The CSS side it is measured from. */
  side: "left" | "right";
  /** What a split cut off there. */
  cut: "before" | "after";
  /** How much of the clip is there with this share of the part's time passed, by how far along its curve is. */
  there(progress: number): number;
}

/** A Loop's wave over a clip, in px. */
export interface LoopWave {
  /** Where its first turn begins; under 0 on the right half of a cut. */
  from: number;
  /** Where its last turn ends. */
  to: number;
  /** One turn and the rest after it. */
  period: number;
  /** One turn. */
  turn: number;
}

/** A direction of a preset, and how far it takes the clip, in output px. */
export interface Way extends Vec2 {
  id: string;
}

/** A part as the canvas shows it, in output px. */
export interface Trail {
  steps: readonly { place: ClipPlacement; opacity: number }[];
  /** The clip's middle at rest. */
  rest: Vec2;
  /** Its middle far away, kept inside the frame. */
  far: Vec2;
}
