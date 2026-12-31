/** What the presets are built from: a start and end, and a loop. */
import type { TextChannel } from "@/modules/text";
import { pairOf } from "@/modules/motion";
import type { EasePresetId } from "@/modules/project";
import { kineticConfig } from "../kinetic.config";
import { defineTextAnimation } from "../kinetic.points";
import type { PresetBasics, TextAnimationPreset } from "../kinetic.types";

/** A start and end preset; it arrives with `ease` and leaves with that curve's pair. */
export function edgePreset(
  id: keyof typeof kineticConfig.edges,
  {
    ease,
    channels,
    endOrder,
    ...common
  }: PresetBasics & {
    ease: EasePresetId;
    channels: TextChannel[];
    endOrder?: TextAnimationPreset["order"];
  },
): TextAnimationPreset {
  const { overlap, each } = kineticConfig.edges[id];
  const edge = { channels, ease: pairOf(ease), ...(endOrder && { endOrder }) };
  return defineTextAnimation({ ...common, id, overlap, each, edge });
}

/** A loop preset. */
export function loopPreset(
  id: keyof typeof kineticConfig.loops,
  { channels, rest, ...common }: PresetBasics & NonNullable<TextAnimationPreset["loop"]>,
): TextAnimationPreset {
  const { overlap, each } = kineticConfig.loops[id];
  return defineTextAnimation({
    ...common,
    id,
    overlap,
    each,
    loop: { channels, ...(rest && { rest }) },
  });
}
