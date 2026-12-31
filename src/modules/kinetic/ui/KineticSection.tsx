import { useMemo, useState } from "react";
import { useKernel, useModule } from "@/core";
import { InspectorSection, type InspectorContext } from "@/modules/inspector";
import type { Clip } from "@/modules/project";
import type { TextWhen } from "@/modules/text";
import { addAnimation } from "../kinetic.commands";
import { kineticConfig } from "../kinetic.config";
import { kineticRef } from "../kinetic.ref";
import type { TextAnimationPreset } from "../kinetic.types";
import { sharedAnimations } from "../logic/shared";
import { AddAnimation } from "./AddAnimation";
import { AnimationItem } from "./AnimationItem";
import { useTextClips } from "./clips.hook";

const { section, panel } = kineticConfig;

/** The text animations of the picked clips: the list, one open at a time, and Add. */
export function KineticSection({ context }: { context: InspectorContext }) {
  const clips = useTextClips(context);
  const [first] = clips;
  return first ? <ClipsAnimations clips={clips} first={first} /> : null;
}

function ClipsAnimations({ clips, first }: { clips: readonly Clip[]; first: Clip }) {
  const { bus } = useKernel();
  const api = useModule(kineticRef);
  const { shared, others } = useMemo(() => sharedAnimations(clips), [clips]);
  // Undefined: the newest. Null: all shut.
  const [picked, setPicked] = useState<string | null>();
  const here = picked === null || shared.some(({ animation }) => animation.id === picked);
  const open = here ? picked : shared.at(-1)?.animation.id;

  const add = async (preset: TextAnimationPreset, when: TextWhen) => {
    const clipIds = clips.map(({ id }) => id);
    const result = await bus.run(addAnimation, { clipIds, preset: preset.id, when });
    if (!result.ok) return;
    setPicked(result.value.animationId);
    api.playOnce(clipIds, result.value.animationId);
  };

  return (
    <InspectorSection
      title={panel.title}
      foldKey={section.id}
      actions={<AddAnimation clip={first} onPick={(preset, when) => void add(preset, when)} />}
    >
      {shared.length === 0 && <p className="text-sm text-muted-foreground">{panel.empty}</p>}
      {shared.map((one) => {
        const { id } = one.animation;
        return (
          <AnimationItem
            key={id}
            shared={one}
            open={open === id}
            onToggle={() => setPicked(open === id ? null : id)}
          />
        );
      })}
      {others && <p className="text-2xs text-muted-foreground">{panel.others}</p>}
    </InspectorSection>
  );
}
