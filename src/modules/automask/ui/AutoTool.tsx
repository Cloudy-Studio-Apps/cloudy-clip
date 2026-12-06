import { Wand2 } from "lucide-react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { maskRef } from "@/modules/mask";
import type { Clip } from "@/modules/project";
import { Button } from "@/ui";
import { automaskRef } from "../automask.ref";

/**
 * The Mask tab's Auto button: puts the preview in picking mode for the clip (on its selected auto
 * mask, else a new one), or leaves it.
 */
export function AutoTool({ clip }: { clip: Clip }) {
  const { ui } = useModule(automaskRef);
  const mask = useModule(maskRef).ui;
  const picking = useStore(ui, (s) => s.picking?.clipId === clip.id);
  const selected = useStore(mask, (s) => s.selectedMaskId);
  const maskId = selected && clip.masks?.[selected]?.shape.kind === "auto" ? selected : null;
  return (
    <Button
      size="sm"
      variant={picking ? "primary" : "secondary"}
      title="Click anything on the picture to mask it"
      aria-pressed={picking}
      onClick={() => ui.setState({ picking: picking ? null : { clipId: clip.id, maskId } })}
    >
      <Wand2 /> Auto
    </Button>
  );
}
