import { expect, it } from "vitest";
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

const EDGES = [
  ["about its pivot", {}],
  ["about a point", { origin: { x: -0.5, y: 0.5 } }],
] as const;

/** The middle of an In, and a pointer 100 px right of the clip's pivot there. */
function midway(edge: Partial<EdgeBlock>) {
  const layer = layerAt(S / 2, edge);
  const { x, y } = layer.transform;
  const pivot = { x: format.width / 2 + x, y: format.height / 2 + y };
  return { layer, start: layer.transform, pivot, near: { x: pivot.x + 100, y: pivot.y } };
}

it.each(EDGES)("a drag during an In moves, scales and turns the resting clip (%s)", (_, edge) => {
  const { layer, start, pivot, near } = midway(edge);
  // Drawn away from rest, or the drags below would show nothing.
  expect(start.x).toBeCloseTo(resting.x - 500);

  const moved = committed(layer, moveTransform(start, { x: 30, y: -20 }, 0).transform)!;
  expect(Object.keys(moved)).toEqual(["x", "y"]);
  expect(moved.x).toBeCloseTo(resting.x + 30);
  expect(moved.y).toBeCloseTo(resting.y - 20);

  const scaledTo = (x: number) =>
    scaleTransform(start, pivot, near, { x: pivot.x + x, y: pivot.y }, layer.shift?.scale);
  const scaled = committed(layer, scaledTo(150))!;
  expect(Object.keys(scaled)).toEqual(["scale"]);
  expect(scaled.scale).toBeCloseTo(resting.scale * 1.5);
  expect(committed(layer, scaledTo(1e6))).toEqual({ scale: 20 });

  const below = { x: pivot.x, y: pivot.y + 100 };
  const turned = committed(layer, rotateTransform(start, pivot, near, below))!;
  expect(Object.keys(turned)).toEqual(["rotation"]);
  expect(turned.rotation).toBeCloseTo(resting.rotation + 90);
});

it.each(EDGES)("a drag during an In snaps and steps where the clip rests (%s)", (_, edge) => {
  const { layer, start, pivot, near } = midway(edge);
  // 5 px short of the middle, while the picture itself is far from it.
  const moved = moveTransform(start, { x: -resting.x - 5, y: 0 }, 8, layer.still);
  expect(moved).toMatchObject({ snappedX: true, snappedY: false });
  const patch = committed(layer, moved.transform)!;
  expect(Object.keys(patch)).toEqual(["x"]);
  expect(patch.x).toBeCloseTo(0);

  const to = { x: pivot.x + 100, y: pivot.y + 40 };
  const stepped = committed(layer, rotateTransform(start, pivot, near, to, 20, layer.still))!;
  expect(stepped.rotation).toBeCloseTo(40);
});
