const MASK = (1n << 64n) - 1n;
const PRIME = 0x100000001b3n;

/** JSON with object keys sorted, so equal values give equal text. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const keys = Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** FNV-1a (64 bit) over the canonical JSON of `value`: 16 hex chars, the same on every run. */
export function stableHash(value: unknown): string {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(canonical(value))) h = ((h ^ BigInt(b)) * PRIME) & MASK;
  return h.toString(16).padStart(16, "0");
}
