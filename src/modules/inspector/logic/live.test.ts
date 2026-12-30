import { describe, expect, it } from "vitest";
import { createPropsLive } from "./live";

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
});
