import { describe, expect, it } from "vitest";
import type { TextEdgeAnimation } from "../text.animation.types";
import { pieceSpan } from "./animations.pace";
import { splitAnimations } from "./animations.split";
import { animationSpans } from "./animations.time";
import { placesOf } from "./units";

const S = 1_000_000;

const edge = (when: "start" | "end", duration: number): TextEdgeAnimation => ({
  id: when,
  preset: "fade",
  when,
  by: "letter",
  order: "forward",
  overlap: 0.5,
  duration,
  delay: 0,
  channels: [{ field: "opacity", away: 0 }],
  ease: { kind: "linear" },
});

describe("timing of text animations", () => {
  it("ends on time whatever the words", () => {
    for (const words of ["a", "👩‍👩‍👧 🎉", "", " \n ", "word ".repeat(100)]) {
      for (const by of ["letter", "word", "line", "all"] as const) {
        const places = placesOf(words, by, "forward");
        expect(places).toBeGreaterThanOrEqual(1);
        expect(pieceSpan({ from: 0, to: S }, places, places - 1, 0.6).to).toBe(S);
      }
    }
  });

  it("shrinks a start and an end that don't fit, without crossing", () => {
    const spans = animationSpans([edge("start", S), edge("end", S)], 0.2 * S);
    expect(spans.get("start")).toEqual({ from: 0, to: 0.1 * S });
    expect(spans.get("end")).toEqual({ from: 0.1 * S, to: 0.2 * S });
  });

  it("fits an animation added to one half of a split to that half", () => {
    const { left, right } = splitAnimations([edge("start", 6 * S)], {
      duration: 10 * S,
      at: 5 * S,
    });
    const onLeft = animationSpans([...left, edge("end", 3 * S)], 5 * S);
    expect(onLeft.get("start")!.to).toBeCloseTo((10 / 3) * S, -1);
    expect(onLeft.get("end")!.from).toBeCloseTo((10 / 3) * S, -1);
    expect(onLeft.get("end")!.to).toBe(5 * S);
    // The 6 s start's piece on the right half doesn't take the new one's room.
    const added = { ...edge("start", 8 * S), id: "new" };
    expect(animationSpans([...right, added], 5 * S).get("new")).toEqual({ from: 0, to: 5 * S });
  });
});
