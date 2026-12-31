import { useMemo, useRef, useState } from "react";
import { useKernel, useModule } from "@/core";
import { InspectorSection, useSelectedClips, type InspectorContext } from "@/modules/inspector";
import type { Clip } from "@/modules/project";
import { isTextClip, type TextWhen } from "@/modules/text";
import { addAnimation } from "../kinetic.commands";
import { kineticConfig } from "../kinetic.config";
import { kineticRef } from "../kinetic.ref";
import type { TextAnimationPreset } from "../kinetic.types";
import { sharedAnimations } from "../logic/shared";
import { AddAnimation } from "./AddAnimation";
import { AnimationItem } from "./AnimationItem";

const { section, panel } = kineticConfig;

/** The text animations of the picked clips: the list, one open at a time, and Add. */
export function KineticSection({ context }: { context: InspectorContext }) {
  const clips = useSelectedClips(context, isTextClip);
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

  const list = useRef<HTMLDivElement>(null);
  const addBox = useRef<HTMLSpanElement>(null);
  /** The row after the one that goes takes the focus, else the one before, else Add. */
  const leave = (row: HTMLElement) => {
    const found = [...(list.current?.querySelectorAll<HTMLElement>("[data-animation-row]") ?? [])];
    const at = found.indexOf(row);
    (found[at + 1] ?? found[at - 1] ?? addBox.current?.querySelector("button"))?.focus();
  };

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
      actions={
        <span ref={addBox}>
          <AddAnimation clip={first} onPick={(preset, when) => void add(preset, when)} />
        </span>
      }
    >
      {shared.length === 0 && !others && (
        <p className="text-sm text-muted-foreground">{panel.empty}</p>
      )}
      <div ref={list} className="flex flex-col gap-1.5 empty:hidden">
        {shared.map((one) => {
          const { id } = one.animation;
          return (
            <AnimationItem
              key={id}
              shared={one}
              open={open === id}
              onToggle={() => setPicked(open === id ? null : id)}
              onRemove={leave}
            />
          );
        })}
      </div>
      {others && <p className="text-2xs text-muted-foreground">{panel.others}</p>}
    </InspectorSection>
  );
}
