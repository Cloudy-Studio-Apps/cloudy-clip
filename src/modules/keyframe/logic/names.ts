import { keyframeConfig } from "../keyframe.config";

/**
 * The name a saved curve gets for what was typed: trimmed, cut to `curves.nameMax`, and numbered
 * (" 2", " 3"…) while it is one of `taken`, ignoring case. Throws for a blank one.
 */
export function freeName(label: string, taken: Iterable<string>): string {
  const max = keyframeConfig.curves.nameMax;
  const name = label.trim().slice(0, max).trimEnd();
  if (!name) throw new Error("A curve needs a name");
  const used = new Set([...taken].map((other) => other.toLowerCase()));
  let free = name;
  for (let n = 2; used.has(free.toLowerCase()); n++) {
    const end = ` ${n}`;
    free = name.slice(0, max - end.length).trimEnd() + end;
  }
  return free;
}
