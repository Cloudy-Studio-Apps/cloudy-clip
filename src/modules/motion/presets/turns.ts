/** The 3D presets: a clip turns, leans or goes round like a card. */
import { motionConfig } from "../motion.config";
import { defineMotionPreset } from "../motion.points";
import { faded, loop, move, plain, sized, swing } from "./options";

const { turns } = motionConfig;

/** A move under the 3D filter. */
const card = (ease: Parameters<typeof move>[0]) => ({ ...move(ease), ...sized, category: "space" });
const cardLoop = { ...loop, category: "space" };

const flip = defineMotionPreset({
  ...card("overshoot"),
  id: "flip",
  name: "Flip",
  duration: turns.flip.duration,
  edge: (o) => [{ field: "turn", away: turns.flip.turn * o.amount }, faded(turns.flip.shown)],
});

const swingIn = defineMotionPreset({
  ...card("spring"),
  id: "swing",
  name: "Swing",
  duration: turns.swing.duration,
  edge: (o) => [{ field: "turn", away: turns.swing.turn * o.amount }, faded(turns.swing.shown)],
});

const lean = defineMotionPreset({
  ...card("snap"),
  id: "lean",
  name: "Lean",
  duration: turns.lean.duration,
  edge: (o) => [
    { field: "tilt", away: turns.lean.tilt * o.amount },
    { field: "depth", away: turns.lean.depth },
    faded(),
  ],
});

const sway3d = defineMotionPreset({
  ...cardLoop,
  ...sized,
  id: "sway-3d",
  name: "Sway 3D",
  duration: turns.sway.duration,
  loop: (o) => [swing("turn", turns.sway.turn * o.amount)],
});

const turntable = defineMotionPreset({
  ...cardLoop,
  ...plain,
  id: "turntable",
  name: "Turntable",
  duration: turns.turntable.duration,
  still: turns.turntable.still,
  loop: () => [
    {
      field: "turn",
      points: [
        { at: 0, value: 0 },
        { at: 1, value: turns.turntable.turn },
      ],
    },
  ],
});

/** The 3D presets, in the order they are offered. */
export const turnPresets = [flip, swingIn, lean, sway3d, turntable];
