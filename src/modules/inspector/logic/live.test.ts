import { describe, expect, it } from "vitest";
import { prop } from "@/modules/element";
import { createPropsLive } from "./live";
import { withOpacity } from "./paths";

describe("createPropsLive", () => {
  it("drops cancelled input: nothing is sent, then or with the next commit", () => {
    const sent: Record<string, unknown>[] = [];
    let shown: Record<string, unknown> | null = null;
    const live = createPropsLive({
      preview: (patch) => (shown = patch),
      read: () => ({ color: "#000000", size: 1 }),
      commit: async (patch) => sent.push(patch),
    });
    live.input({ color: "#ff0000" });
    live.cancel();
    expect([sent, shown]).toEqual([[], null]);
    live.commit({ size: 2 });
    expect(sent).toEqual([{ size: 2 }]);
  });

  it("a color field says only what changed, and never an earlier step of its drag", () => {
    const start = { outline: { color: "#000000" }, shadow: { color: "#000000", opacity: 0.5 } };
    /** What a drag through these colors and opacities commits; `read` is what the values are now. */
    const dragged = (
      path: string,
      steps: [string, number][],
      read: Record<string, unknown> = start,
    ) => {
      const sent: Record<string, unknown>[] = [];
      const live = createPropsLive({
        preview: () => {},
        read: () => read,
        commit: async (patch) => sent.push(patch),
      });
      const spec = path === "shadow.color" ? prop.color({ opacity: "opacity" }) : prop.color();
      const { change } = withOpacity(path, spec, start, live);
      steps.forEach(([color, alpha], i) => change(color, alpha, { done: i === steps.length - 1 }));
      return sent;
    };
    const [from, other] = ["#000000", "#111111"];

    // A field without an opacity always reports 1.
    expect(
      dragged("outline.color", [
        [other, 1],
        [from, 1],
      ]),
    ).toEqual([]);
    expect(dragged("outline.color", [[other, 1]])).toEqual([{ outline: { color: other } }]);
    // Several cues have no common value to read: the first one's reaches them all.
    expect(dragged("outline.color", [[from, 1]], {})).toEqual([{ outline: { color: from } }]);

    expect(
      dragged("shadow.color", [
        [other, 0.5],
        [from, 0.5],
      ]),
    ).toEqual([]);
    expect(
      dragged("shadow.color", [
        [from, 0.5],
        [other, 0.5],
      ]),
    ).toEqual([{ shadow: { color: other } }]);
    expect(dragged("shadow.color", [[from, 0.2]])).toEqual([{ shadow: { opacity: 0.2 } }]);
    expect(dragged("shadow.color", [[other, 0.2]])).toEqual([
      { shadow: { color: other, opacity: 0.2 } },
    ]);
    expect(
      dragged("shadow.color", [
        [other, 0.2],
        [from, 0.2],
      ]),
    ).toEqual([{ shadow: { opacity: 0.2 } }]);
    expect(dragged("shadow.color", [[from, 0.5]], {})).toEqual([{ shadow: start.shadow }]);
  });
});
