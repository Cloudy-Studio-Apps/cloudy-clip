import { expect, it } from "vitest";
import type { TextAnimation, TextEdgeAnimation, TextPiece } from "../text.animation.types";
import type { PiecePlan } from "../text.draw.types";
import { cursorAt } from "./animations.cursor";
import { MOMENTS } from "./animations.moments";
import { splitAnimations } from "./animations.split";
import { animationSpans } from "./animations.time";

const S = 1_000_000;
const PIECES = 3;

const base = {
  id: "a",
  preset: "p",
  by: "letter",
  order: "forward",
  overlap: 0.5,
  duration: S,
  delay: 0,
} as const;
const edge = (when: "start" | "end", more?: Partial<TextEdgeAnimation>): TextAnimation => ({
  ...base,
  when,
  channels: [{ field: "x", away: 1 }],
  ease: { kind: "linear" },
  ...more,
});
const loop: TextAnimation = {
  ...base,
  id: "l",
  when: "loop",
  duration: 0.7 * S,
  rest: 0.2 * S,
  channels: [
    {
      field: "x",
      points: [
        { at: 0, value: 0, ease: { kind: "linear" } },
        { at: 1, value: 1, ease: { kind: "linear" } },
      ],
    },
  ],
};

const pieces = Array.from({ length: PIECES }, (_, i) => ({ line: 0, x: i }) as TextPiece);

/** What shows `t` after the clip's start: how far each piece is moved, and the cursor. */
function frame(list: readonly TextAnimation[], duration: number, t: number) {
  const spans = animationSpans(list, duration);
  const moved = pieces.map((_, place) =>
    list.reduce((sum, animation) => {
      const span = spans.get(animation.id)!;
      const piece = { t, span, places: PIECES, place };
      return sum + MOMENTS[animation.when].value(animation, animation.channels[0]!, piece);
    }, 0),
  );
  const places = [0, 1, 2];
  const plan = {
    pieces,
    groups: [
      {
        unitOf: places,
        movers: list.map((_, index) => ({ index, places: PIECES, placeOf: places })),
      },
    ],
  } as unknown as PiecePlan;
  return { moved, cursor: cursorAt(plan, list, spans, t) };
}

const CASES: Record<string, TextAnimation[]> = {
  start: [edge("start")],
  "start that waits": [edge("start", { delay: S })],
  end: [edge("end")],
  "end that leaves early": [edge("end", { delay: S })],
  loop: [loop],
  "typing cursor": [edge("start", { cursor: true })],
  "all at once": [edge("start", { delay: 0.5 * S }), edge("end", { id: "e" }), loop],
};

// 1.2 s is just after the typing cursor's last letter.
const CUTS = [0.3 * S, 0.8 * S, 1.2 * S, 3.5 * S];

it.each(Object.entries(CASES))("looks the same split, and split again: %s", (_name, list) => {
  const duration = 4 * S;
  const looksAsWhole = (half: TextAnimation[], from: number, length: number) => {
    for (let i = 0; Math.round((i * S) / 60) < length; i++) {
      const t = Math.round((i * S) / 60);
      const got = frame(half, length, t);
      const whole = frame(list, duration, from + t);
      got.moved.forEach((value, p) => expect(value).toBeCloseTo(whole.moved[p]!, 3));
      expect(got.cursor).toEqual(whole.cursor);
    }
  };
  for (const at of CUTS) {
    const { left, right } = splitAnimations(list, { duration, at });
    looksAsWhole(left, 0, at);
    looksAsWhole(right, at, duration - at);
    const again = splitAnimations(right, { duration: duration - at, at: 0.1 * S });
    looksAsWhole(again.left, at, 0.1 * S);
    looksAsWhole(again.right, at + 0.1 * S, duration - at - 0.1 * S);
  }
});
