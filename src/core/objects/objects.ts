import type { Changes } from "./objects.types";

/** `values` without the ones that are undefined. */
export function definedOnly<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

/** `base` with the values given; null takes one away. */
export function patched<T extends object>(base: T, changes: Changes<T>): T {
  const given = Object.entries({ ...base, ...definedOnly(changes) });
  return Object.fromEntries(given.filter(([, value]) => value !== null)) as T;
}

/** Whether a value is a plain object (a group of values), not an array or null. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Structural equality of plain values (numbers, strings, arrays, objects). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => deepEqual(item, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
}
