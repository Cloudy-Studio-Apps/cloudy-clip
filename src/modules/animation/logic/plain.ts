import { isPlainObject } from "@/core";

/**
 * The first thing in a value a project file couldn't keep (a function, a class instance, `NaN`,
 * null, undefined), in words, or undefined when it is all plain data.
 */
export function plainProblem(value: unknown, at = "the value"): string | undefined {
  if (typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)) return;
  const inside = (key: string | number) => (at === "the value" ? `${key}` : `${at}.${key}`);
  if (Array.isArray(value)) {
    // By index, so a hole in the list counts as undefined.
    for (let i = 0; i < value.length; i++) {
      const problem = plainProblem(value[i], inside(i));
      if (problem) return problem;
    }
    return;
  }
  const prototype: unknown = isPlainObject(value) ? Object.getPrototypeOf(value) : undefined;
  if (isPlainObject(value) && (prototype === Object.prototype || prototype === null)) {
    for (const [key, member] of Object.entries(value)) {
      const problem = plainProblem(member, inside(key));
      if (problem) return problem;
    }
    return;
  }
  const what =
    typeof value === "function"
      ? "a function"
      : isPlainObject(value)
        ? "a class instance"
        : String(value);
  return `${at} is ${what}`;
}
