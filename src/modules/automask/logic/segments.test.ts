import { describe, expect, it } from "vitest";
import { createEmptyProject } from "@/modules/project";
import type { AutoPrompt, ClipMask, MediaKind } from "@/modules/project";
import type { AutoShape } from "../automask.types";
import { matteName, segmentsOf, wanted } from "./segments";

const S = 1_000_000;
const prompt = (sec: number, x = 0.5): AutoPrompt => ({
  at: sec * S,
  points: [{ x, y: 0.5, include: true }],
});
const shape = (over: Partial<AutoShape> = {}): AutoShape => ({
  kind: "auto",
  prompts: [prompt(2), prompt(6)],
  range: { from: 0, to: 10 * S },
  quality: "faster",
  refine: { consistency: 30, cleanup: 20, edge: 0 },
  ...over,
});
const names = (s: AutoShape, file = "m1@1") => segmentsOf(s, file).map((x) => x.name);

describe("segmentsOf", () => {
  it("cuts the range at clicked frames", () => {
    const [a, b, c, ...rest] = segmentsOf(shape(), "m1@1");
    expect(rest).toEqual([]);
    expect([a?.from, a?.to, a?.start, a?.end?.at]).toEqual([0, 2 * S, null, 2 * S]);
    expect([b?.from, b?.to, b?.start?.at, b?.end?.at]).toEqual([2 * S, 6 * S, 2 * S, 6 * S]);
    expect([c?.from, c?.to, c?.start?.at, c?.end]).toEqual([6 * S, 10 * S, 6 * S, null]);
  });

  it("a new click splits only its segment", () => {
    const before = names(shape());
    const after = names(shape({ prompts: [prompt(2), prompt(6), prompt(8)] }));
    expect(after).toHaveLength(4);
    expect(after.slice(0, 2)).toEqual(before.slice(0, 2));
    expect(after).not.toContain(before[2]);
  });

  it("changing a frame's clicks renames only the segments touching it", () => {
    const before = names(shape());
    const after = names(shape({ prompts: [prompt(2), prompt(6, 0.9)] }));
    expect(after[0]).toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(after[2]).not.toBe(before[2]);
  });

  it("widening keeps inner names", () => {
    const narrow = names(shape({ range: { from: 2 * S, to: 10 * S } }));
    const wide = names(shape());
    expect(narrow).toHaveLength(2);
    expect(wide).toHaveLength(3);
    expect(wide.slice(1)).toEqual(narrow);
  });

  it("names change with the file revision", () => {
    const a = names(shape(), "m1@1");
    const b = names(shape(), "m1@2");
    expect(a.some((n) => b.includes(n))).toBe(false);
  });

  it("quality renames every segment, refine only the matte", () => {
    const base = shape();
    const better = shape({ quality: "better" });
    expect(names(better).some((n) => names(base).includes(n))).toBe(false);
    const refined = shape({ refine: { consistency: 80, cleanup: 20, edge: 0 } });
    expect(names(refined)).toEqual(names(base));
    expect(matteName(refined, "m1@1")).not.toBe(matteName(base, "m1@1"));
  });
});

describe("wanted", () => {
  const mask = (id: string, s: AutoShape): ClipMask => ({
    id,
    name: id,
    color: "blue",
    mode: "add",
    opacity: 1,
    feather: 0,
    expansion: 0,
    x: 0,
    y: 0,
    rotation: 0,
    shape: s,
  });
  const project = (kind: MediaKind = "video") => {
    const p = createEmptyProject();
    p.media.m1 = { id: "m1", name: "m", path: "/m", kind, size: 1 };
    p.clips.c1 = {
      id: "c1",
      mediaId: "m1",
      masks: {
        a: mask("a", shape()),
        b: mask("b", shape({ range: null })),
        c: mask("c", shape()),
      },
    } as never;
    return p;
  };

  it("skips the mask being picked and masks without a range", () => {
    const w = wanted(project(), () => 1, { clipId: "c1", maskId: "c" });
    expect(w.map((x) => x.maskId)).toEqual(["a"]);
    expect(w[0]?.segments).toHaveLength(3);
    expect(w[0]?.matte).toMatch(/^matte-[0-9a-f]{16}$/);
  });

  it("a still with a prompt is wanted without a range", () => {
    const w = wanted(project("image"), () => 1, null);
    expect(w.map((x) => x.maskId)).toEqual(["a", "b", "c"]);
    expect(w[0]).toMatchObject({ still: true, segments: [] });
    expect(w[0]?.matte).toMatch(/^still-[0-9a-f]{16}$/);
  });
});
