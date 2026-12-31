import { Square } from "lucide-react";
import { radians } from "@/core";
import { defineElement, paintStyle, prop, type DrawEnv } from "@/modules/element";
import type { Paint } from "@/modules/project";
import { solidConfig } from "./solid.config";

function drawSolid(ctx: CanvasRenderingContext2D, fill: Paint, env: DrawEnv): void {
  const { placement: place, kx, ky } = env;
  ctx.save();
  ctx.setTransform(kx, 0, 0, ky, 0, 0);
  ctx.translate(place.cx, place.cy);
  ctx.rotate(radians(place.rotation));
  ctx.scale(place.flipX ? -1 : 1, place.flipY ? -1 : 1);
  ctx.fillStyle = paintStyle(ctx, fill, place.width, place.height);
  ctx.fillRect(-place.width / 2, -place.height / 2, place.width, place.height);
  ctx.restore();
}

const side = (label: string) =>
  prop.number({ ...solidConfig.side, unit: "px", label, keyframes: false });

/**
 * A flat colour or gradient on the timeline. It holds its own copy, so removing the library solid
 * leaves it. A clip that stores no size follows its composition's frame.
 */
export const solidElement = defineElement({
  kind: "solid",
  name: "Solid color",
  source: "none",
  tracks: ["video"],
  supports: { transform: true, composite: true, follow: true, space: true },
  properties: {
    fill: prop.paint({ label: "Fill" }),
    width: side("W"),
    height: side("H"),
  },
  layout: [
    { title: "Fill", items: ["fill"] },
    { title: "Size", items: [{ row: ["width", "height"], label: "Size" }] },
  ],
  defaults: (format) => ({
    fill: solidConfig.defaultFill,
    width: format.width,
    height: format.height,
  }),
  display: () => ({ icon: Square, color: "clip-type", label: "Solid color", body: "none" }),
  picture: {
    fit: "none",
    size: (props) => ({ width: Number(props.width), height: Number(props.height) }),
    draw: (ctx, props, env) => drawSolid(ctx, props.fill, env),
    constant: () => true,
    followsFrame: (clip) => clip.props.width === undefined && clip.props.height === undefined,
  },
});
