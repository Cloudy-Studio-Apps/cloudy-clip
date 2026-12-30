import { deepEqual } from "@/core";
import { getPath, mergeProps, type PropSpec } from "@/modules/element";
import type { ColorChangeInfo } from "@/ui";
import type { PropsLive } from "../inspector.types";

/** A patch that sets `value` at a dotted path: `("outline.width", 4)` → `{ outline: { width: 4 } }`. */
export function pathPatch(path: string, value: unknown): Record<string, unknown> {
  return path.split(".").reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<
    string,
    unknown
  >;
}

/**
 * The sibling opacity a color or paint field edits with its value, when its spec names one, and what
 * a change of the field does with `live`. Only the one that changed is sent, so a keyed one the user
 * didn't touch gets no key.
 */
export function withOpacity(
  path: string,
  spec: PropSpec,
  values: Record<string, unknown>,
  live: PropsLive,
): {
  opacity?: number;
  change(value: unknown, alpha: number | undefined, info: ColorChangeInfo): void;
} {
  const parent = path.slice(0, path.lastIndexOf(".") + 1);
  const sibling = spec.opacity ? parent + spec.opacity : undefined;
  const opacity = sibling ? Number(getPath(values, sibling) ?? 1) : undefined;
  return {
    opacity,
    change(value, alpha, info) {
      if (info.dropped) return live.cancel();
      const sameValue = deepEqual(value, getPath(values, path));
      const sameOpacity = alpha === opacity;
      // Back where it began: a drag shows nothing, a release still says both (several cues may differ).
      const back = sameValue && sameOpacity;
      if (back && !info.done) return live.cancel();
      const patch = mergeProps(
        back || !sameValue ? pathPatch(path, value) : {},
        sibling && (back || !sameOpacity) ? pathPatch(sibling, alpha) : {},
      );
      if (info.done) live.commit(patch);
      else live.input(patch);
    },
  };
}
