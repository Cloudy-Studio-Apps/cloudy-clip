import { clamp01 } from "@/core";
import type { ClipFollow, KeyEase, LapKind, PathRepeat } from "../project.types";
import { projectConfig } from "../project.config";
import { easeProgress } from "./ease";
import { glideParts } from "./glide";

const glide = (up: number, down: number): KeyEase => ({
  kind: "curve",
  parts: glideParts(up, down),
});

const soft = projectConfig.path.softShare;
/** How a lap back and forth moves, by whether it starts at a turn and whether it ends at one. */
const TURNS = {
  neither: glide(0, 0),
  start: glide(soft, 0),
  end: glide(0, soft),
  both: glide(soft, soft),
};

function turnsOf(lap: number, laps: number): KeyEase {
  if (lap > 0) return lap < laps - 1 ? TURNS.both : TURNS.start;
  return lap < laps - 1 ? TURNS.end : TURNS.neither;
}

/** The moment, 0 to 1, when a curve that only rises is at `height`. */
function momentAt(ease: KeyEase, height: number): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < projectConfig.ease.readSteps; i++) {
    const mid = (low + high) / 2;
    if (easeProgress(ease, mid) < height) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

const even: LapKind = { place: (u) => u, solve: (place) => place };

/** Every way a trip repeats along its path. */
export const LAPS: Record<PathRepeat, LapKind> = {
  once: even,
  loop: even,
  pingpong: {
    place(u, lap, laps) {
      const way = easeProgress(turnsOf(lap, laps), u);
      return lap % 2 ? 1 - way : way;
    },
    solve: (place, lap, laps) => momentAt(turnsOf(lap, laps), lap % 2 ? 1 - place : place),
  },
};

/** Which lap, from 0, a moment of the whole trip (`progress`) is in. */
export function lapAt({ laps }: ClipFollow, progress: number): number {
  return Math.min(laps - 1, Math.floor(clamp01(progress) * laps));
}

/**
 * Where on the path a moment of the whole trip is: 0 its start, 1 its end. A trip that goes past its
 * own ends (`progress` under 0 or over 1) goes past the path's by the same share, however many laps.
 */
export function placeOf(follow: ClipFollow, progress: number): number {
  const { repeat, laps } = follow;
  const inside = clamp01(progress);
  const lap = lapAt(follow, inside);
  const place = LAPS[repeat].place(inside * laps - lap, lap, laps);
  const over = progress - inside;
  // A last lap that runs backwards ends at the path's start (0, or next to it by rounding).
  return over > 0 && place < 0.5 ? place - over : place + over;
}

/**
 * The moment of the whole trip when lap `lap`, from 0, is at `place` on the path. Always in that lap: the
 * end of one that isn't the last is just before the next starts.
 */
export function progressAt({ repeat, laps }: ClipFollow, lap: number, place: number): number {
  const passed = LAPS[repeat].solve(place, lap, laps);
  const most = lap < laps - 1 ? 1 - projectConfig.path.lapEdge : 1;
  return (lap + Math.min(passed, most)) / laps;
}
