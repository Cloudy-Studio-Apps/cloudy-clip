/** The values a part moves, from its preset, its options and what is added to it. */
import { clamp } from "@/core";
import {
  MOTION_FIELDS,
  projectConfig,
  type EdgeChannel,
  type LoopChannel,
  type MotionAdd,
  type MotionField,
  type MotionPart,
} from "@/modules/project";
import type { MotionPresetDefinition } from "../motion.types";

/** What each thing in `add` moves. */
const ADDED: { [K in keyof MotionAdd]-?: (value: NonNullable<MotionAdd[K]>) => EdgeChannel } = {
  fade: () => ({ field: "opacity", away: 0 }),
  size: (away) => ({ field: "scale", away }),
  turn: (away) => ({ field: "rotation", away }),
};

/**
 * One channel per field, inside its range. Of two, the slower one says when it is at rest (`by`): Fade
 * on a preset that is opaque early makes it fade all the way.
 */
function joined(channels: readonly EdgeChannel[]): EdgeChannel[] {
  const byField = new Map<MotionField, EdgeChannel>();
  for (const { field, away, by = 1 } of channels) {
    const { min, max } = projectConfig.motion.ranges[field];
    const { rest, join } = MOTION_FIELDS[field];
    const other = byField.get(field);
    const slower = other ? Math.max(by, other.by ?? 1) : by;
    byField.set(field, {
      field,
      away: clamp(join(other?.away ?? rest, away), min, max),
      ...(slower < 1 && { by: slower }),
    });
  }
  return [...byField.values()];
}

/** The values a part moves. The one place that writes a block's `channels`. */
export function channelsOf(
  preset: MotionPresetDefinition,
  part: MotionPart,
  options: Record<string, unknown>,
  add: MotionAdd = {},
): EdgeChannel[] | LoopChannel[] {
  if (part === "loop") return preset.loop?.(options) ?? [];
  const added = Object.entries(add).map(([name, value]) =>
    (ADDED[name as keyof MotionAdd] as (value: unknown) => EdgeChannel)(value),
  );
  return joined([...(preset.edge?.(options) ?? []), ...added]);
}
