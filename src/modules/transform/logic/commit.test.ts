import { describe, expect, it } from "vitest";
import {
  seedProject,
  type Clip,
  type ClipTransform,
  type EdgeBlock,
  type EdgeChannel,
} from "@/modules/project";
import type { VisibleLayer } from "../transform.types";
import { TRANSFORM_KEYS, transformPatch, unshift } from "./commit";
import { moveTransform, rotateTransform, scaleTransform } from "./gestures";
import { visibleLayers } from "./layers";

const S = 1_000_000;
const format = { width: 1000, height: 2000, fps: 30 };
const resting = { x: 40, y: -60, scale: 0.8, rotation: 10 };
const channels: EdgeChannel[] = [
  { field: "x", away: -1 },
  { field: "y", away: 0.5 },
  { field: "scale", away: 0.2 },
  { field: "rotation", away: -70 },
];
const elements = {
  get: () => ({
    definition: { picture: { source: "element", size: () => ({ width: 400, height: 200 }) } },
    groups: [
      { id: "transform", properties: Object.fromEntries(TRANSFORM_KEYS.map((k) => [k, {}])) },
    ],
  }),
  resolve: () => ({}),
} as unknown as Parameters<typeof visibleLayers>[2];

/** The box of a clip at rest at `resting`, `t` after it starts to come in with every value moving. */
function layerAt(t: number, edge: Partial<EdgeBlock>): VisibleLayer {
  const enter = { preset: "test", duration: S, delay: 0, options: {}, channels, ...edge };
  const clip = {
    id: "a",
    trackId: "v1",
    kind: "text",
    start: 0,
    sourceIn: 0,
    duration: 5 * S,
    props: {},
    transform: resting as ClipTransform,
    motion: { in: { ease: { kind: "linear" }, ...enter } },
  } satisfies Clip;
  const track = { id: "v1", kind: "video", name: "", clipIds: ["a"], muted: false, hidden: false };
  const state = seedProject({ format, clips: { a: clip }, tracks: { v1: track as never } });
  const measure = (() => 0) as unknown as Parameters<typeof visibleLayers>[5];
  return visibleLayers(state, state.compositions.c1!, elements, () => undefined, t, measure)[0]!;
}

/** What a drag from the box as drawn writes. */
const committed = ({ transform, shift, fields }: VisibleLayer, dragged: ClipTransform) =>
  transformPatch(unshift(transform, shift), unshift(dragged, shift), fields);

describe.each([
  ["about its pivot", {}],
  ["about a point", { origin: { x: -0.5, y: 0.5 } }],
])("a canvas drag in the middle of an In %s", (_name, edge) => {
  const layer = layerAt(S / 2, edge);
  const { transform: start } = layer;
  // Drawn away from rest, or the drags below would show nothing.
  it("starts where the picture is drawn", () => expect(start.x).toBeCloseTo(resting.x - 500));

  const pivot = { x: format.width / 2 + start.x, y: format.height / 2 + start.y };
  const near = { x: pivot.x + 100, y: pivot.y };

  it("moves the resting clip by the drag", () => {
    const patch = committed(layer, moveTransform(start, { x: 30, y: -20 }, 0).transform)!;
    expect(Object.keys(patch)).toEqual(["x", "y"]);
    expect(patch.x).toBeCloseTo(resting.x + 30);
    expect(patch.y).toBeCloseTo(resting.y - 20);
  });

  it("snaps where the clip will rest", () => {
    // 5 px short of the middle, while the picture itself is far from it.
    const moved = moveTransform(start, { x: -resting.x - 5, y: 0 }, 8, layer.still);
    expect(moved).toMatchObject({ snappedX: true, snappedY: false });
    const patch = committed(layer, moved.transform)!;
    expect(Object.keys(patch)).toEqual(["x"]);
    expect(patch.x).toBeCloseTo(0);
  });

  it("scales the resting clip by the same factor, up to its own limit", () => {
    const to = (x: number) =>
      scaleTransform(start, pivot, near, { x: pivot.x + x, y: pivot.y }, layer.shift?.scale);
    const patch = committed(layer, to(150))!;
    expect(Object.keys(patch)).toEqual(["scale"]);
    expect(patch.scale).toBeCloseTo(resting.scale * 1.5);
    expect(committed(layer, to(1e6))).toEqual({ scale: 20 });
  });

  it("turns the resting clip by the same angle", () => {
    const patch = committed(
      layer,
      rotateTransform(start, pivot, near, { x: pivot.x, y: pivot.y + 100 }),
    )!;
    expect(Object.keys(patch)).toEqual(["rotation"]);
    expect(patch.rotation).toBeCloseTo(resting.rotation + 90);
  });

  it("steps the angle the clip will rest at", () => {
    const to = { x: pivot.x + 100, y: pivot.y + 40 };
    const patch = committed(layer, rotateTransform(start, pivot, near, to, 20, layer.still))!;
    expect(patch.rotation).toBeCloseTo(40);
  });
});
