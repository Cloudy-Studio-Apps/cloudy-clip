import type { ModuleContext } from "@/core";
import { defineKeyTarget, keyField, type KeyField, type KeyTarget } from "@/modules/animation";
import { formatOfTrack, projectRef, type KeyValue } from "@/modules/project";
import { setProps } from "./element.commands";
import { elementRef } from "./element.ref";
import { keyableFields } from "./logic/keyable";
import { enumLabel } from "./logic/labels";
import { getPath } from "./logic/values";

/** A patch with `value` at a dotted path: `("a.b", 1)` is `{ a: { b: 1 } }`. */
function patchAt(path: string, value: KeyValue): Record<string, unknown> {
  return path.split(".").reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<
    string,
    unknown
  >;
}

/** The element's own fields as keyable ones: its numbers, colors, paints, enums and booleans. */
export function elementKeys(ctx: Pick<ModuleContext, "require">): KeyTarget {
  return defineKeyTarget({
    id: "element",
    fields(clip, track) {
      const api = ctx.require(elementRef);
      const element = api.get(clip.kind ?? "media");
      if (!element) return [];
      // Defaults follow the composition's format, which neither the clip nor its track holds, so it
      // comes from the live store.
      const format = formatOfTrack(ctx.require(projectRef).store.getState(), clip.trackId);
      return keyableFields(element, clip, track).map(({ path, spec, blend, shared }): KeyField => {
        const field = {
          path,
          ...element.names.get(path)!,
          ...(shared && { shared: true as const }),
          live: true,
          read: (at) => getPath(api.resolve(at, format), path) as KeyValue,
          commitStatic: (run, ownerId, value) =>
            run.execute(setProps, { clipIds: [ownerId], patch: patchAt(path, value) }),
        } satisfies Partial<KeyField>;
        if (blend === "color" || blend === "paint") return keyField[blend](field);
        if (blend === "step") {
          const labels =
            spec.values &&
            Object.fromEntries(spec.values.map((v) => [v, enumLabel(v, spec.labels)]));
          return keyField.step({ ...field, values: spec.values, labels });
        }
        const display = {
          scale: spec.display?.scale,
          unit: spec.display?.unit ?? spec.unit,
          step: spec.ui?.step ?? spec.step,
        };
        return keyField.number({ ...field, range: spec, wrap: spec.wrap, display });
      });
    },
  });
}
