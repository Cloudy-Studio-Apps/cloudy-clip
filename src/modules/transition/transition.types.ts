import type { z } from "zod";
import type { Cut, MixClip, MixFn } from "@/modules/junction";
import type { PropertyTree } from "@/modules/element";
import type { ProjectFormat, Vec2 } from "@/modules/project";

/** A look of transition (dissolve, wipe, glitch…): declared once with `defineTransitionPreset`. */
export interface TransitionPresetDefinition {
  id: string;
  name: string;
  category:
    | "basic"
    | "motion"
    | "camera"
    | "light"
    | "blur"
    | "distort"
    | "glitch"
    | "overlay"
    | (string & {});
  /** Label of the chip on a junction; variants share their base's family. Defaults to `name`. */
  family?: string;
  /** The preset's options. */
  properties: PropertyTree;
  defaults(format: ProjectFormat): Record<string, unknown>;
  mix: MixFn;
  /**
   * It also works on one clip alone, coming out of nothing: its `mix` then gets a clear picture as `a` and a
   * clip that may be transparent as `b`, on a canvas the size of that clip. The `motion` module lists it as a way
   * to enter and to leave (`mix` backwards). Not for a look that paints a color or a light of its own over the frame.
   */
  alone?: TransitionAlone;
  /** Optional faster thumbnail draw; defaults to `mix` over two sample pictures. */
  thumbnail?: MixFn;
}

/** How a transition preset is listed for one clip alone. */
export interface TransitionAlone {
  /** What it is called there. Defaults to its `family`, else its `name`. */
  name?: string;
  /** It cuts from `a` to `b` in the middle: only the half that shows the clip is played, over the whole time. */
  cuts?: true;
  /** How far it paints past the clip's bounds on each side, in px of `clip`. Missing means it stays inside. */
  reach?(clip: MixClip): Vec2;
}

/** What a transition junction stores in its `props`. */
export interface TransitionProps {
  /** Id of a registered preset. */
  preset: string;
  /** The preset's option values that differ from its defaults. */
  options: Record<string, unknown>;
}

/** The transition module's API: the presets contributed to `transitionPresets`. */
export interface TransitionApi {
  /** The preset with this id. */
  find(id: string): TransitionPresetDefinition | undefined;
  /** Every preset, in contribution order. */
  list(): readonly TransitionPresetDefinition[];
  /** The schema of a patch of the preset's options. */
  optionsSchema(preset: TransitionPresetDefinition): z.ZodObject;
}

declare module "@/modules/element" {
  interface CustomProps {
    /** `prop.custom("transition-options", {})`: the options of the chosen preset. */
    "transition-options": Record<string, never>;
  }
  interface CustomValues {
    "transition-options": Record<string, unknown>;
  }
}

/** What a press on a preset tile reports. */
export interface PresetGestureHandlers {
  onClick(): void;
  /** The cut under the pointer while dragging that can take a transition, or null. */
  cutAt(clientX: number, clientY: number): Cut | null;
  /** Called when the hovered cut changes (null when there is none). */
  onHover(cut: Cut | null): void;
  /** Released over a cut. */
  onDrop(cut: Cut): void;
}

/** The two sample pictures a thumbnail mixes, as CSS colors. */
export interface SampleColors {
  a: string;
  b: string;
}

/** Blocks over a canvas: the first one's corner and their size in canvas px, and which ones there are. */
export interface BlockGrid {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The first column and row, counted from the one that is always the same. */
  col: number;
  row: number;
  cols: number;
  rows: number;
}

/** Scratch objects kept per destination canvas (R9), so nothing is allocated per frame. */
export interface Scratch {
  ghost?: HTMLCanvasElement;
  /** One canvas per blur level (Woosh). */
  blur?: HTMLCanvasElement[];
  dissolve?: {
    key: string;
    values: Float32Array;
    canvas: HTMLCanvasElement;
    image: ImageData;
  };
}
