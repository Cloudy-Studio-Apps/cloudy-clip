/** The loops: moves a clip repeats while it is there. */
import type { LoopChannel, MotionField } from "@/modules/project";
import { motionConfig } from "../motion.config";
import { defineMotionPreset } from "../motion.points";
import { amount } from "./options";

const { defaults, loops, wave } = motionConfig;

const loop = { category: "move", parts: ["loop"] as const };
const sized = { properties: { amount }, defaults: () => ({ amount: defaults.amount }) };
const plain = { properties: {}, defaults: () => ({}) };

/** From rest to `size`, to the other side and back, `cycles` times a turn: a sine wave. */
function swing(field: MotionField, size: number, cycles = 1): LoopChannel {
  const tops = Array.from({ length: cycles * 2 }, (_, i) => ({
    at: (i * 2 + 1) / (cycles * 4),
    value: i % 2 === 0 ? size : -size,
    ease: i === cycles * 2 - 1 ? wave.arrive : wave.between,
  }));
  return { field, points: [{ at: 0, value: 0, ease: wave.leave }, ...tops, { at: 1, value: 0 }] };
}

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
