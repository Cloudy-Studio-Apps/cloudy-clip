import type { ModuleContext } from "@/core";
import { defineKeyTarget, keyField, type KeyField, type KeyTarget } from "@/modules/animation";
import { formatOfTrack, projectRef, type KeyValue } from "@/modules/project";
import { setProps } from "./element.commands";
import { elementRef } from "./element.ref";
import { keyableFields } from "./logic/keyable";
import { labelOf } from "./logic/labels";
import { getPath } from "./logic/values";

/** A patch with `value` at a dotted path: `("a.b", 1)` is `{ a: { b: 1 } }`. */
function patchAt(path: string, value: KeyValue): Record<string, unknown> {
  return path.split(".").reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<
    string,
    unknown
  >;
}

/** The element's own fields as keyable ones: every number, color, enum and boolean its kind declares. */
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
        const group = element.groups.find((g) => path.startsWith(`${g.key}.`));
        const field = {
          path,
          label: spec.label ?? labelOf(path),
          section: group?.label ?? element.definition.name,
          ...(shared && { shared: true as const }),
          read: (at) => getPath(api.resolve(at, format), path) as KeyValue,
          commitStatic: (run, ownerId, value) =>
            run.execute(setProps, { clipIds: [ownerId], patch: patchAt(path, value) }),
        } satisfies Partial<KeyField>;
        if (blend === "color") return keyField.color(field);
        if (blend === "step") {
          return keyField.step({ ...field, values: spec.values, labels: spec.labels });
        }
        return keyField.number({ ...field, range: spec, wrap: spec.wrap });
      });
    },
  });
}
