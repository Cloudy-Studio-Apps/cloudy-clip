/** The ready-made loops. */
import { bump, swing } from "@/modules/motion";
import type { TextField, TextLoopChannel } from "@/modules/text";
import { kineticConfig } from "../kinetic.config";
import { loopPreset } from "./options";

const { wave, pulse, swing: rock, jitter } = kineticConfig.loops;

/** A value through its steps, straight from one to the next. */
function shaken(field: keyof typeof jitter.steps & TextField): TextLoopChannel {
  const steps = jitter.steps[field];
  return {
    field,
    points: steps.map((step, i) => ({ at: i / (steps.length - 1), value: step * jitter[field] })),
  };
}

/** The loops, in the order they are offered. */
export const loopPresets = [
  loopPreset("wave", {
    name: "Wave",
    by: "letter",
    order: "forward",
    channels: [bump("y", 0, wave.y)],
  }),
  loopPreset("pulse", {
    name: "Pulse",
    by: "word",
    order: "forward",
    channels: [bump("scale", 1, pulse.scale)],
  }),
  loopPreset("swing", {
    name: "Swing",
    by: "letter",
    order: "forward",
    pivot: { x: 0, y: rock.pivotY },
    channels: [swing("rotation", rock.rotation)],
  }),
  loopPreset("jitter", {
    name: "Jitter",
    by: "letter",
    order: "random",
    channels: [shaken("x"), shaken("y"), shaken("rotation")],
  }),
];
