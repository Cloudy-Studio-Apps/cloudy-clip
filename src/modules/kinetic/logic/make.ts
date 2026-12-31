/** A preset as an animation of a clip, and how long a new one is. */
import { definedOnly, type Micros } from "@/core";
import { projectConfig, type Clip } from "@/modules/project";
import {
  displayText,
  placesOf,
  textConfig,
  textStyleOf,
  type TextAnimation,
  type TextAnimationBase,
  type TextWhen,
} from "@/modules/text";
import { kineticConfig } from "../kinetic.config";
import type { TextAnimationPreset } from "../kinetic.types";

const { length, sides, movements } = kineticConfig;

/** Whether a preset can play then. */
export const playsAt = (preset: TextAnimationPreset, when: TextWhen): boolean =>
  preset[movements[when]] !== undefined;

/** A text clip's words as they are drawn, and its length. */
export function wordsOf(clip: Clip): { text: string; duration: Micros } {
  const { text = textConfig.defaults.words } = clip.props as { text?: string };
  // Only the capitals matter, and those don't depend on the frame's format.
  const style = textStyleOf(clip, projectConfig.format);
  return { text: displayText(text, style), duration: clip.duration };
}

/** How long a new animation is, so that each piece takes `each`; a loop: one turn of `each`. */
export function lengthOf(
  { when, by, order, overlap }: Pick<TextAnimation, "when" | "by" | "order" | "overlap">,
  each: Micros,
  clip: { text: string; duration: Micros },
): Micros {
  if (when === "loop") return each;
  const whole = each * (1 + (placesOf(clip.text, by, order) - 1) * (1 - overlap));
  const most = clip.duration * length.most;
  return Math.max(1, Math.round(Math.min(Math.max(whole, length.least), most)));
}

/** A preset as a new animation of a clip. `when` is one the preset has. */
export function animationFrom(
  preset: TextAnimationPreset,
  when: TextWhen,
  id: string,
  clip: { text: string; duration: Micros },
): TextAnimation {
  const { edge, loop, overlap, by, pivot, reveal, cursor, each } = preset;
  const order = (when === "end" && edge?.endOrder) || preset.order;
  const base: Omit<TextAnimationBase, "duration"> = {
    id,
    preset: preset.id,
    by,
    order,
    overlap,
    delay: 0,
    ...definedOnly({ pivot }),
  };
  const duration = lengthOf({ when, by, order, overlap }, each, clip);
  if (when === "loop") {
    return { ...base, when, duration, channels: loop!.channels, ...definedOnly(loop!) };
  }
  return {
    ...base,
    when,
    duration,
    channels: edge!.channels,
    ease: edge!.ease[sides[when]],
    ...definedOnly({ reveal, cursor }),
  };
}
