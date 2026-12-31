import { expect, it } from "vitest";
import { presetEase } from "@/modules/project";
import { reached } from "./reached";

it.each(["elastic", "spring", "bounce", "overshoot"])(
  "never goes back while %s swings, so a blur doesn't return",
  (id) => {
    const way = Array.from({ length: 101 }, (_, i) => reached(presetEase(id), i / 100));
    expect(way).toEqual([...way].sort((a, b) => a - b));
    expect(way.at(-1)).toBe(1);
  },
);
