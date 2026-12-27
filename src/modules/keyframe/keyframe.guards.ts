import { z } from "zod";

/** A time in microseconds, from 0. */
export const time = z.number().int().min(0).describe("Microseconds");

/** One key, as the commands name it. */
export const keyRef = z.object({
  clipId: z.string(),
  path: z.string().describe('The field, e.g. "transform.x"'),
  keyId: z.string(),
});

/** A value a key can hold. */
export const keyValue = z.union([z.number(), z.string(), z.boolean()]);

/** Groups keys by clip and path, once each, in the order given. */
export function grouped<T extends { clipId: string; path: string; keyId: string }>(
  keys: readonly T[],
) {
  const seen = new Set<string>();
  const out = new Map<string, Map<string, T[]>>();
  for (const key of keys) {
    const id = `${key.clipId}\n${key.path}\n${key.keyId}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const paths = out.get(key.clipId) ?? new Map<string, T[]>();
    out.set(key.clipId, paths);
    paths.set(key.path, [...(paths.get(key.path) ?? []), key]);
  }
  return out;
}
