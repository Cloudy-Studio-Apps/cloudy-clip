import { prop } from "@/modules/element";
import { defineTransitionPreset } from "../transition.points";
import { clamp01, eased } from "../logic/easing";
import { easeProp, softnessProp } from "./presets.props";
import { areaOf, drawOnly, revealThrough } from "./presets.mask";

/** b over a through a moving linear-gradient mask. */
export const wipePreset = defineTransitionPreset({
  id: "wipe",
  name: "Left to right",
  family: "Wipe",
  category: "basic",
  alone: {},
  properties: {
    direction: prop.enum(["left", "right", "up", "down"]),
    softness: softnessProp(),
    ease: easeProp(),
  },
  defaults: () => ({ direction: "right", softness: 0.3, ease: "ease" }),
  mix(ctx, a, b, progress, props, env) {
    const area = areaOf(ctx, env);
    const p = clamp01(eased(props, progress)); // a wipe can't show overshoot
    if (p <= 0) return drawOnly(ctx, a);
    const direction = String(props.direction ?? "right");
    const s = Math.min(1, Math.max(0, Number(props.softness ?? 0.3)));
    // The edge travels along the axis from `from` to `to`.
    const horizontal = direction === "left" || direction === "right";
    const forward = direction === "right" || direction === "down";
    const length = horizontal ? area.width : area.height;
    // The gradient line spans u in [-s, 1+s] of the axis, so the soft edge never gets squeezed.
    const dx = horizontal ? (forward ? 1 : -1) : 0;
    const dy = horizontal ? 0 : forward ? 1 : -1;
    const ox = area.x + (horizontal && !forward ? area.width : 0);
    const oy = area.y + (!horizontal && !forward ? area.height : 0);
    const at = (u: number): [number, number] => [ox + dx * u * length, oy + dy * u * length];
    const [gx0, gy0] = at(-s);
    const [gx1, gy1] = at(1 + s);
    const end = p * (1 + s); // the edge's far side, as a fraction of the axis
    const offset = (u: number) => (u + s) / (1 + 2 * s);
    const gradient = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    gradient.addColorStop(offset(end - s), "rgba(0,0,0,1)");
    gradient.addColorStop(Math.min(1, offset(end) + 1e-6), "rgba(0,0,0,0)");
    revealThrough(ctx, a, b, gradient);
  },
});
