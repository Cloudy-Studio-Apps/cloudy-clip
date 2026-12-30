import { z } from "zod";
import { createSavedStore } from "@/core";
import { keyEase } from "@/modules/project";
import { keyframeConfig } from "./keyframe.config";
import type { SavedCurves } from "./keyframe.types";

const curve = z.object({
  id: z.string(),
  label: z.string(),
  // A `value` curve is measured in one field's units, so it can't be offered to others.
  ease: keyEase.refine((ease) => ease.kind !== "value"),
});

/** Each curve is parsed on its own: a broken one is dropped alone, never the whole list. */
const saved = z.object({
  curves: z.array(z.unknown()).transform((entries) =>
    entries.flatMap((entry) => {
      const parsed = curve.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    }),
  ),
});

/** Creates the user's own curves of one kernel, kept with the app and never in a project. */
export function createSavedCurves() {
  return createSavedStore<SavedCurves>(keyframeConfig.curves.storageKey, saved, { curves: [] });
}
