import { Pin } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { cn, IconButton } from "@/ui";
import { keyframeRef } from "../keyframe.ref";

interface PinButtonProps {
  /** The row (`rowId`). */
  id: string;
  color: string;
  onPress: () => void;
}

/**
 * Keeps a row's curve on show next to the highlighted one's. It shows under the pointer, with the focus and
 * while it is on, and its room is always kept.
 */
export function PinButton({ id, color, onPress }: PinButtonProps) {
  const { view } = useModule(keyframeRef);
  const pinned = useStore(view, (s) => s.pinned.includes(id));
  return (
    <IconButton
      label="Keep this curve on show"
      aria-pressed={pinned}
      className={cn(
        "ml-auto !size-[18px] -outline-offset-2 focus-visible:opacity-100 [&_svg]:!size-3",
        pinned ? "[&_svg]:fill-current" : "opacity-0 group-hover/cell:opacity-100",
      )}
      style={pinned ? { color } : undefined}
      onClick={(e) => {
        // Not a press on the row, which would highlight it.
        e.stopPropagation();
        onPress();
      }}
    >
      <Pin />
    </IconButton>
  );
}
