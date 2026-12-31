/** The loops: moves a clip repeats while it is there. */
import { motionConfig } from "../motion.config";
import { defineMotionPreset } from "../motion.points";
import { loop, plain, sized, swing } from "./options";

const { loops, wave } = motionConfig;

const pulse = defineMotionPreset({
  ...loop,
  ...sized,
  id: "pulse",
  name: "Pulse",
  duration: loops.pulse.duration,
  still: loops.pulse.still,
  loop: (o) => [
    {
      field: "scale",
      points: [
        { at: 0, value: 1, ease: wave.between },
        { at: 0.5, value: 1 + loops.pulse.grow * o.amount, ease: wave.between },
        { at: 1, value: 1 },
      ],
    },
  ],
});

const float = defineMotionPreset({
  ...loop,
  ...sized,
  id: "float",
  name: "Float",
  duration: loops.float.duration,
  loop: (o) => [swing("y", loops.float.y * o.amount)],
});

const sway = defineMotionPreset({
  ...loop,
  ...sized,
  id: "sway",
  name: "Sway",
  duration: loops.sway.duration,
  loop: (o) => [swing("rotation", loops.sway.rotation * o.amount)],
});

const turn = defineMotionPreset({
  ...loop,
  ...plain,
  id: "turn",
  name: "Turn",
  duration: loops.turn.duration,
  still: loops.turn.still,
  loop: () => [
    {
      field: "rotation",
      points: [
        { at: 0, value: 0 },
        { at: 1, value: loops.turn.rotation },
      ],
    },
  ],
});

const shake = defineMotionPreset({
  ...loop,
  ...sized,
  id: "shake",
  name: "Shake",
  duration: loops.shake.duration,
  still: loops.shake.still,
  loop: (o) => [
    swing("x", loops.shake.x * o.amount, loops.shake.cycles),
    swing("rotation", loops.shake.rotation * o.amount),
  ],
});

const blink = defineMotionPreset({
  ...loop,
  ...plain,
  id: "blink",
  name: "Blink",
  duration: loops.blink.duration,
  still: loops.blink.still,
  loop: () => [
    {
      field: "opacity",
      points: [
        { at: 0, value: 1, ease: { kind: "hold" } },
        { at: loops.blink.at, value: loops.blink.opacity },
      ],
    },
  ],
});

/** The loops, in the order they are offered. */
export const loopPresets = [pulse, float, sway, turn, shake, blink];
