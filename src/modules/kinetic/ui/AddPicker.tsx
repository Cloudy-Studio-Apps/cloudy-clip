import { useEffect, useRef } from "react";
import { useModule, usePoint } from "@/core";
import type { Clip } from "@/modules/project";
import { textWhen, type TextWhen } from "@/modules/text";
import { SegmentedControl } from "@/ui";
import { kineticConfig } from "../kinetic.config";
import { textAnimationPresets } from "../kinetic.points";
import { kineticRef } from "../kinetic.ref";
import type { TextAnimationPreset } from "../kinetic.types";
import { AnimationTile } from "./AnimationTile";

const { panel, whens } = kineticConfig;

interface AddPickerProps {
  clip: Clip;
  when: TextWhen;
  onWhen(when: TextWhen): void;
  onPick(preset: TextAnimationPreset): void;
}

/** Start, End or Loop, and a tile for each animation that can play then. */
export function AddPicker({ clip, when, onWhen, onPick }: AddPickerProps) {
  const { list } = useModule(kineticRef);
  // `list` reads the point: this renders again when a preset comes or goes.
  usePoint(textAnimationPresets);
  const box = useRef<HTMLDivElement>(null);
  // The panel is at the end of the document: without this, Tab wouldn't come to it.
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, []);

  return (
    <div ref={box} className="flex w-72 flex-col gap-2">
      <SegmentedControl
        label={panel.pick}
        options={textWhen.options.map((value) => ({ value, label: whens[value] }))}
        value={when}
        onChange={onWhen}
      />
      <div className="grid grid-cols-3 gap-2">
        {list(when).map((preset) => (
          <AnimationTile
            key={`${when}:${preset.id}`}
            preset={preset}
            when={when}
            clip={clip}
            onPick={() => onPick(preset)}
          />
        ))}
      </div>
    </div>
  );
}
