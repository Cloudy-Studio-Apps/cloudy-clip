import { useState } from "react";
import { Plus } from "lucide-react";
import type { Clip } from "@/modules/project";
import type { TextWhen } from "@/modules/text";
import { Button, Popover } from "@/ui";
import { kineticConfig } from "../kinetic.config";
import type { TextAnimationPreset } from "../kinetic.types";
import { AddPicker } from "./AddPicker";

interface AddAnimationProps {
  /** The clip whose style the tiles are drawn in. */
  clip: Clip;
  onPick(preset: TextAnimationPreset, when: TextWhen): void;
}

/** The Add button and the panel of tiles it opens. */
export function AddAnimation({ clip, onPick }: AddAnimationProps) {
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState<TextWhen>("start");
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      side="left"
      trigger={
        <Button size="sm">
          <Plus aria-hidden className="size-3.5" />
          {kineticConfig.panel.add}
        </Button>
      }
    >
      <AddPicker
        clip={clip}
        when={when}
        onWhen={setWhen}
        onPick={(preset) => {
          setOpen(false);
          onPick(preset, when);
        }}
      />
    </Popover>
  );
}
