/** The In and Out moves. */
import { presetEase, type EasePresetId, type EdgeChannel } from "@/modules/project";
import { motionConfig } from "../motion.config";
import { defineMotionPreset } from "../motion.points";
import { amount, direction, distance } from "./options";

const { defaults, directions, leaves, moves } = motionConfig;

/** What every move is, with the curve it arrives with; it leaves with that one's pair. */
const move = (ease: EasePresetId) => {
  const pairs: Partial<Record<EasePresetId, EasePresetId>> = leaves;
  return {
    category: "move",
    parts: ["in", "out"] as const,
    ease: { in: presetEase(ease)!, out: presetEase(pairs[ease] ?? leaves.otherwise)! },
  };
};

const faded = (by?: number): EdgeChannel => ({ field: "opacity", away: 0, ...(by && { by }) });

/** Off to a side, `far` of the frame times `factor`. */
const toward = (side: keyof typeof directions, far: { x: number; y: number }, factor: number) =>
  (["x", "y"] as const).flatMap((field): EdgeChannel[] => {
    const away = directions[side][field] * far[field] * factor;
    return away === 0 ? [] : [{ field, away }];
  });

const fade = defineMotionPreset({
  ...move("ease"),
  id: "fade",
  name: "Fade",
  duration: moves.fade.duration,
  still: moves.fade.still,
  properties: {},
  defaults: () => ({}),
  edge: () => [faded()],
});

const slide = defineMotionPreset({
  ...move("snap"),
  id: "slide",
  name: "Slide",
  duration: moves.slide.duration,
  properties: { direction, distance },
  defaults: () => ({ direction: moves.slide.direction, distance: defaults.distance }),
  edge: (o) => toward(o.direction, moves.slide, o.distance),
});

const rise = defineMotionPreset({
  ...move("snap"),
  id: "rise",
  name: "Rise",
  duration: moves.rise.duration,
  properties: { direction, distance },
  defaults: () => ({ direction: moves.rise.direction, distance: defaults.distance }),
  edge: (o) => [...toward(o.direction, moves.rise, o.distance), faded()],
});

const pop = defineMotionPreset({
  ...move("overshoot"),
  id: "pop",
  name: "Pop",
  duration: moves.pop.duration,
  still: moves.pop.still,
  properties: {},
  defaults: () => ({}),
  edge: () => [{ field: "scale", away: 0 }, faded(moves.pop.shown)],
});

const spring = defineMotionPreset({
  ...move("spring"),
  id: "spring",
  name: "Spring",
  duration: moves.spring.duration,
  still: moves.spring.still,
  properties: {},
  defaults: () => ({}),
  edge: () => [{ field: "scale", away: 0 }, faded(moves.spring.shown)],
});

const zoom = defineMotionPreset({
  ...move("snap"),
  id: "zoom",
  name: "Zoom",
  duration: moves.zoom.duration,
  properties: { amount },
  defaults: () => ({ amount: defaults.amount }),
  edge: (o) => [{ field: "scale", away: 1 + moves.zoom.grow * o.amount }, faded()],
});

const drop = defineMotionPreset({
  ...move("bounce"),
  id: "drop",
  name: "Drop",
  duration: moves.drop.duration,
  still: moves.drop.still,
  properties: { distance },
  defaults: () => ({ distance: defaults.distance }),
  edge: (o) => [{ field: "y", away: moves.drop.y * o.distance }],
});

const spin = defineMotionPreset({
  ...move("snap"),
  id: "spin",
  name: "Spin",
  duration: moves.spin.duration,
  still: moves.spin.still,
  properties: { amount },
  defaults: () => ({ amount: defaults.amount }),
  edge: (o) => [
    { field: "rotation", away: moves.spin.rotation * o.amount },
    { field: "scale", away: 0 },
    faded(moves.spin.shown),
  ],
});

/** The moves, in the order they are offered. */
export const movePresets = [fade, slide, rise, pop, spring, zoom, drop, spin];
