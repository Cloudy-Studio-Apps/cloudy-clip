import type { CSSProperties } from "react";
import type { Clip } from "@/modules/project";
import { lastsText } from "../logic/bar";
import type { Bar } from "../path.bar.types";
import type { TripSpan } from "../path.types";

/** A share as CSS. */
export const percent = (share: number) => `${share * 100}%`;

/**
 * The CSS variables a bar's boxes are placed by: where the trip leaves and arrives, as shares of the
 * clip's width, so zooming moves nothing here.
 */
export function barEnds(clip: Clip, { leaves, arrives }: TripSpan): CSSProperties {
  const share = (time: number) => percent((time - clip.start) / clip.duration);
  return { "--leaves": share(leaves), "--arrives": share(arrives) } as CSSProperties;
}

/** Redraws a bar (`PathBar`'s root) in the DOM while a drag runs. Its marks and laps are the same ones. */
export function paintBar(root: HTMLElement, clip: Clip, bar: Bar): void {
  for (const [name, value] of Object.entries(barEnds(clip, bar))) {
    root.style.setProperty(name, value);
  }
  root.querySelector("[data-bar-drawing]")?.setAttribute("d", bar.drawing);
  root.querySelectorAll("[data-bar-lasts]").forEach((el) => {
    el.textContent = lastsText(bar, clip.follow?.laps ?? 1);
  });
  root.querySelectorAll<HTMLElement>("[data-lap]").forEach((el, i) => {
    const at = bar.laps[i];
    if (at !== undefined) el.style.left = percent(at);
  });
  for (const { id, at } of bar.marks) {
    const mark = root.querySelector<HTMLElement>(`[data-mark="${id}"]`);
    if (mark) mark.style.left = percent(at);
  }
}
