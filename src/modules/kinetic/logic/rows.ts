/** The rows of an animation's settings: when each shows, and how it reads, writes and resets. */
import { microsToSeconds, secondsToMicros } from "@/core";
import type { Clip } from "@/modules/project";
import { textWhen, type TextAnimation, type TextOrder, type TextUnit } from "@/modules/text";
import { kineticConfig } from "../kinetic.config";
import type { AnimationRow, TextAnimationPreset } from "../kinetic.types";
import { animationFrom, lengthOf, playsAt, wordsOf } from "./make";

const { rows, units, orders, whens } = kineticConfig;

/** A preset's own values for an animation of a clip; undefined without one that plays then. */
export function ownValues(
  preset: TextAnimationPreset | undefined,
  animation: TextAnimation,
  clip: Clip,
): TextAnimation | undefined {
  if (!preset || !playsAt(preset, animation.when)) return undefined;
  const words = wordsOf(clip);
  const own = animationFrom(preset, animation.when, animation.id, words);
  // Its length goes by how the animation divides the words now.
  return { ...own, duration: lengthOf(animation, preset.each, words) };
}

const optionsOf = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

const ALL = textWhen.options;

/** A time as a slider shows it: seconds, to the hundredth. */
const seconds = (time: number) => Math.round(microsToSeconds(time) * 100) / 100;

/** The rows, in the order they show. */
export const ANIMATION_ROWS: readonly AnimationRow[] = [
  {
    id: "when",
    control: "segmented",
    whens: ALL,
    fixed: true,
    label: () => rows.when.label,
    read: ({ when }) => when,
    // Only the times the preset has; without it, the one it is.
    options: ({ when }, preset) =>
      ALL.filter((time) => (preset ? playsAt(preset, time) : time === when)).map((value) => ({
        value,
        label: whens[value],
      })),
    write: (value) => ({ when: textWhen.parse(value) }),
  },
  {
    id: "by",
    control: "segmented",
    whens: ALL,
    label: () => rows.by.label,
    read: ({ by }) => by,
    options: () => optionsOf(units),
    write: (value) => ({ by: value as TextUnit }),
  },
  {
    id: "order",
    control: "select",
    whens: ALL,
    pieces: true,
    label: () => rows.order.label,
    read: ({ order }) => order,
    options: () => optionsOf(orders),
    write: (value) => ({ order: value as TextOrder }),
  },
  {
    id: "overlap",
    control: "slider",
    whens: ALL,
    pieces: true,
    label: () => rows.overlap.label,
    range: rows.overlap.range,
    read: ({ overlap }) => Math.round(overlap * 100),
    write: (shown) => ({ overlap: shown / 100 }),
  },
  {
    id: "duration",
    control: "slider",
    whens: ALL,
    label: (when) => (when === "loop" ? rows.duration.turn : rows.duration.label),
    range: rows.duration.range,
    reset: { duration: null },
    read: ({ duration }) => seconds(duration),
    write: (shown) => ({ duration: secondsToMicros(shown) }),
  },
  {
    id: "delay",
    control: "slider",
    whens: ALL,
    label: (when) => (when === "end" ? rows.delay.early : rows.delay.label),
    range: rows.delay.range,
    // The right half of a cut loop has a wait under 0: it began before the clip.
    read: ({ delay }) => Math.max(0, seconds(delay)),
    write: (shown) => ({ delay: secondsToMicros(shown) }),
  },
  {
    id: "ease",
    control: "curve",
    whens: ["start", "end"],
    label: () => rows.ease.label,
    reset: { ease: null },
    read: (animation) => (animation.when === "loop" ? undefined : animation.ease),
    write: (ease) => ({ ease }),
  },
  {
    id: "rest",
    control: "slider",
    whens: ["loop"],
    label: () => rows.rest.label,
    range: rows.rest.range,
    read: (animation) => seconds((animation.when === "loop" && animation.rest) || 0),
    write: (shown) => ({ rest: shown > 0 ? secondsToMicros(shown) : null }),
  },
];

/** The rows an animation shows. */
export const rowsOf = ({ when, by }: TextAnimation): readonly AnimationRow[] =>
  ANIMATION_ROWS.filter((row) => row.whens.includes(when) && !(row.pieces && by === "all"));
