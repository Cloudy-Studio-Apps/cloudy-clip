import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule, usePoint } from "@/core";
import { useOpenFormat, type Clip, type MotionPart } from "@/modules/project";
import { transitionPresets } from "@/modules/transition";
import { Button, SegmentedControl } from "@/ui";
import { freshBlock } from "../motion.change";
import { motionConfig } from "../motion.config";
import { motionPresets } from "../motion.points";
import { motionRef } from "../motion.ref";
import type { MotionPresetDefinition } from "../motion.types";
import { PresetTile } from "./PresetTile";

interface PresetGridProps {
  part: MotionPart;
  clips: readonly Clip[];
  /** A preset, or null for None. */
  onPick(preset: MotionPresetDefinition | null): void;
}

const ALL = "";
const names: Readonly<Record<string, string>> = motionConfig.categories;

/** The presets of a part to pick one from, under their filters, None first. */
export function PresetGrid({ part, clips, onPick }: PresetGridProps) {
  const { view, list } = useModule(motionRef);
  const category = useStore(view, (s) => s.category);
  // The list is another one when either has changed.
  const own = usePoint(motionPresets);
  const transitions = usePoint(transitionPresets);
  const format = useOpenFormat();
  const presets = useMemo(
    () => list(part).map((preset) => ({ preset, block: freshBlock(preset, part, format) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `list` reads both points
    [list, own, transitions, format, part],
  );
  const categories = [...new Set(presets.map(({ preset }) => preset.category))];
  const current = new Set(clips.map((clip) => clip.motion?.[part]?.preset));
  const isOn = (id: string | undefined) => current.size === 1 && current.has(id);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-hand text-md font-bold">How it {motionConfig.parts[part].how}</h3>
        <Button size="sm" data-motion-next="" onClick={() => view.setState({ choosing: false })}>
          Back
        </Button>
      </div>
      {categories.length > 1 && (
        <SegmentedControl
          label="Kinds of animation"
          options={[
            { value: ALL, label: "All" },
            ...categories.map((id) => ({ value: id, label: names[id] ?? id })),
          ]}
          value={category ?? ALL}
          onChange={(id) => view.setState({ category: id === ALL ? null : id })}
        />
      )}
      <div className="grid grid-cols-3 gap-2">
        <PresetTile part={part} name="None" on={isOn(undefined)} onPick={() => onPick(null)} />
        {presets
          .filter(({ preset }) => category === null || preset.category === category)
          .map(({ preset, block }) => (
            <PresetTile
              key={preset.id}
              part={part}
              block={block}
              still={preset.still?.[part]}
              name={preset.name}
              on={isOn(preset.id)}
              onPick={() => onPick(preset)}
            />
          ))}
      </div>
    </div>
  );
}
