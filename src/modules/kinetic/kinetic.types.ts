/** Text animation presets, the module's API and what a change of a text's animations asks for. */
import type { Micros } from "@/core";
import type { ClipId, Clip, KeyEase, Vec2 } from "@/modules/project";
import type { TextChannel, TextLoopChannel, TextOrder, TextUnit, TextWhen } from "@/modules/text";

/** A ready-made text animation: what a new one on a clip is filled in with. */
export interface TextAnimationPreset {
  id: string;
  name: string;
  by: TextUnit;
  order: TextOrder;
  overlap: number;
  /** How long one piece takes; a loop: one turn. */
  each: Micros;
  reveal?: true;
  cursor?: true;
  pivot?: Vec2;
  /** One entry makes both Start and End. */
  edge?: { channels: TextChannel[]; ease: Record<"in" | "out", KeyEase>; endOrder?: TextOrder };
  loop?: { channels: TextLoopChannel[]; rest?: Micros };
}

/** The kinetic module's API, `ctx.require(kineticRef)`. */
export interface KineticApi {
  /** Every preset, or those that can play at `when`. */
  list(when?: TextWhen): readonly TextAnimationPreset[];
  find(id: string): TextAnimationPreset | undefined;
  /** Whether a clip can have text animations: it is a text clip. */
  supported(clip: Clip): boolean;
  /**
   * Plays one animation of some clips once in the user's preview. Only for what the user did: never for
   * an agent's edit.
   */
  playOnce(clipIds: readonly ClipId[], animationId: string): void;
}

/** What of an animation can be set; a value left out stays. */
export interface AnimationValues {
  by?: TextUnit;
  order?: TextOrder;
  overlap?: number;
  /** Of the whole animation; a loop: one turn. null: the preset's own. */
  duration?: Micros | null;
  delay?: Micros;
  /** Start and End only. null: the preset's own. */
  ease?: KeyEase | null;
}

/** One change of a clip's list of animations; see `changedAnimations`. */
export type AnimationChange =
  | ({ op: "add"; id: string; preset: string; when: TextWhen } & AnimationValues)
  | ({
      op: "change";
      id: string;
      preset?: string;
      when?: TextWhen;
      on?: boolean;
      /** Loop only. null: none. */
      rest?: Micros | null;
    } & AnimationValues)
  | { op: "remove"; ids?: readonly string[] };
