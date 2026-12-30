/** What redraws the clip in ways no transition does: Blur and Flash to enter and leave, Glitch while it stays. */
import { clamp01 } from "@/core";
import { glitchPreset } from "@/modules/transition";
import { blurRoom, drawBlurred } from "../logic/blur";
import { motionConfig } from "../motion.config";
import { defineMotionPreset } from "../motion.points";
import { amount, faded, pairOf } from "./options";

const { defaults, effects } = motionConfig;

const sized = {
  category: "effect",
  properties: { amount },
  defaults: () => ({ amount: defaults.amount }),
};
const edge = { ...sized, parts: ["in", "out"] as const, ease: pairOf("out") };

const blur = defineMotionPreset({
  ...edge,
  id: "blur",
  name: "Blur",
  duration: effects.blur.duration,
  still: effects.blur.still,
  edge: () => [faded()],
  reach: (o, clip) => blurRoom(effects.blur.spread * o.amount, clip),
  mix(ctx, _, clip, progress, o, env) {
    drawBlurred(ctx, clip, effects.blur.spread * Number(o.amount) * (1 - progress), env);
  },
});

const flash = defineMotionPreset({
  ...edge,
  id: "flash",
  name: "Flash",
  duration: effects.flash.duration,
  still: effects.flash.still,
  edge: () => [faded(effects.flash.shown)],
  mix(ctx, _, clip, progress, o) {
    const { width, height } = ctx.canvas;
    ctx.drawImage(clip, 0, 0, width, height);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = clamp01((1 - progress) * Number(o.amount));
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
  },
});

const glitch = defineMotionPreset({
  ...sized,
  id: "glitch-loop",
  name: "Glitch",
  parts: ["loop"],
  duration: effects.glitch.duration,
  still: effects.glitch.still,
  reach: (_, clip) => glitchPreset.alone!.reach!(clip),
  idle: (turn) => turn <= effects.glitch.from || turn >= effects.glitch.to,
  mix(ctx, a, b, turn, o, env) {
    const { from, to } = effects.glitch;
    const intensity = clamp01(effects.glitch.intensity * Number(o.amount));
    const options = { ...glitchPreset.defaults(env.format), intensity };
    glitchPreset.mix(ctx, a, b, clamp01((turn - from) / (to - from)), options, env);
  },
});

/** The effects, in the order they are offered. */
export const effectPresets = [blur, flash, glitch];
