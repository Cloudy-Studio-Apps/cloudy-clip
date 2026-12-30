import { getPath, mergeProps, type PropSpec } from "@/modules/element";

/** A patch that sets `value` at a dotted path: `("outline.width", 4)` → `{ outline: { width: 4 } }`. */
export function pathPatch(path: string, value: unknown): Record<string, unknown> {
  return path.split(".").reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<
    string,
    unknown
  >;
}

/**
 * The sibling opacity a color or paint field edits with its value, when its spec names one: what it
 * is now, and the patch that writes the value and, then, the opacity.
 */
export function withOpacity(
  path: string,
  spec: PropSpec,
  values: Record<string, unknown>,
): { opacity?: number; patch(value: unknown, alpha?: number): Record<string, unknown> } {
  const parent = path.slice(0, path.lastIndexOf(".") + 1);
  const sibling = spec.opacity ? parent + spec.opacity : undefined;
  return {
    opacity: sibling ? Number(getPath(values, sibling) ?? 1) : undefined,
    patch: (value, alpha) =>
      sibling
        ? mergeProps(pathPatch(path, value), pathPatch(sibling, alpha))
        : pathPatch(path, value),
  };
}
