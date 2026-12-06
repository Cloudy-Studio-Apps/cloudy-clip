import { cn } from "@/ui";
import type { AutoTagInfo } from "../automask.types";

const TONES: Record<AutoTagInfo["tone"], string> = {
  idle: "text-muted-foreground",
  ready: "text-online",
  busy: "text-primary",
  warn: "text-sand-300",
};

/** A small outlined state word of an auto mask: the row's tag and the section's status. */
export function AutoTag({ tag }: { tag: AutoTagInfo }) {
  return (
    <span
      className={cn(
        "shrink-0 whitespace-nowrap rounded-xs px-1 font-mono text-2xs font-bold shadow-[inset_0_0_0_1px_currentColor]",
        TONES[tag.tone],
      )}
    >
      {tag.label}
    </span>
  );
}
