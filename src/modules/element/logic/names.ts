import type { LayoutSource, ResolvedItem } from "../element.types";
import { labelOf } from "./labels";
import { resolveLayout } from "./layout";

/** Where the panel draws a field: its section, and the labelled row it sits in. */
type Place = { section: string; row?: string };

/** `label` after `head`: "Stretch" + "Width" → "Stretch width"; "X" and "RGB" keep their case. */
function join(head: string, label: string): string {
  if (head.toLowerCase() === label.toLowerCase()) return head;
  const keep = label.length === 1 || label === label.toUpperCase();
  return `${head} ${keep ? label : label.charAt(0).toLowerCase() + label.slice(1)}`;
}

/** How many times each value occurs. */
function counts(values: readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const value of values) out.set(value, (out.get(value) ?? 0) + 1);
  return out;
}

/**
 * Each field's full name and section, by path, following the panel's layout: the row's label or the
 * property group's before the field's own ("Position X", "Outline color"), the section's title only
 * when two fields would be called the same. A declared `name` is used as it is.
 */
export function fieldNames(
  element: LayoutSource,
): ReadonlyMap<string, { label: string; section: string }> {
  const { definition, fields, groups } = element;
  const places = new Map<string, Place>();
  const labels = new Map<string, string>();

  const place = (path: string, at: Place) => {
    if (!places.has(path) || at.row !== undefined) places.set(path, at);
  };
  const walk = (items: readonly ResolvedItem[], at: Place) => {
    for (const item of items) {
      if (item.type === "row") walk(item.items, { ...at, row: item.label ?? at.row });
      if (item.type === "sub") {
        if (item.header) place(item.header, at);
        walk(item.items, at);
      }
      if (item.type !== "field") continue;
      labels.set(item.path, item.label);
      place(item.path, at);
      // A color's opacity has no item of its own: it sits with the color.
      const spec = fields.get(item.path);
      if (spec?.kind === "color" && spec.opacity) {
        place(item.path.slice(0, item.path.lastIndexOf(".") + 1) + spec.opacity, at);
      }
    }
  };
  for (const section of resolveLayout(element, () => "").sections) {
    const at = { section: section.title };
    if (section.header) place(section.header, at);
    walk(section.items, at);
  }

  const named = [...fields]
    .filter(([, spec]) => spec.kind !== "group")
    .map(([path, spec]) => {
      const parent = path.slice(0, Math.max(0, path.lastIndexOf(".")));
      const group = fields.get(parent);
      const head = group?.kind === "group" ? (group.label ?? labelOf(parent)) : undefined;
      const at = places.get(path);
      const own = labels.get(path) ?? spec.label ?? labelOf(path);
      const prefix = at?.row ?? head;
      const section =
        at?.section ||
        (head ?? groups.find((g) => g.key === parent)?.label ?? labelOf(definition.kind));
      return {
        path,
        section,
        // A declared `name` or a row or group already tells it apart from its section.
        prefixed: spec.name !== undefined || prefix !== undefined,
        label: spec.name ?? (prefix === undefined ? own : join(prefix, own)),
      };
    });
  const first = counts(named.map((n) => n.label));
  for (const n of named) {
    if (!n.prefixed && first.get(n.label)! > 1) n.label = join(n.section, n.label);
  }
  // Last resort, for declarations that still name two fields alike (a plugin's).
  const second = counts(named.map((n) => n.label));
  return new Map(
    named.map(({ path, label, section }) => [
      path,
      { label: second.get(label)! > 1 ? `${label} (${path})` : label, section },
    ]),
  );
}
