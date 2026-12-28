import {
  contentTime,
  KEY_PATHS,
  pathPointAt,
  placeOf,
  trackValue,
  type Clip,
  type MotionPath,
} from "@/modules/project";
import { pathConfig } from "../path.config";
import { tripSpan } from "./followers";

/**
 * Where on its path a clip is at even times of its trip, from when it leaves to when it arrives: far
 * apart is fast. A long trip has them further apart in time. None without two Progress keys.
 */
export function tripPlaces(clip: Clip): number[] {
  const trip = tripSpan(clip);
  const track = clip.animation?.[KEY_PATHS.progress];
  const { follow } = clip;
  if (!trip || !track || !follow) return [];
  const { dotEvery, mostDots } = pathConfig.line;
  const length = trip.arrives - trip.leaves;
  const every = Math.max(dotEvery, length / mostDots);
  return Array.from({ length: Math.floor(length / every) + 1 }, (_, i) => {
    const time = Math.round(trip.leaves + i * every);
    return placeOf(follow, Number(trackValue(track, contentTime(clip, time))));
  });
}

/** An SVG path with a very short line at each place, which round caps draw as dots. */
export function dotsData(path: MotionPath, places: readonly number[]): string {
  return places
    .map((place) => {
      const { x, y } = pathPointAt(path, place);
      return `M${x},${y}h${pathConfig.line.dotLength}`;
    })
    .join("");
}
