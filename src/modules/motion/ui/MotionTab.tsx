import { useCallback, useMemo } from "react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { animationRef } from "@/modules/animation";
import { InspectorSection, type InspectorContext } from "@/modules/inspector";
import {
  isJoined,
  projectRef,
  type Clip,
  type EdgeBlock,
  type MotionPart,
} from "@/modules/project";
import { keyedFields } from "../logic/keyed";
import { meeting } from "../logic/overlap";
import { hasOwnEase, shortenedTo, subjectOf } from "../logic/subject";
import { setMotion } from "../motion.commands";
import { motionRef } from "../motion.ref";
import type { MotionTabValue } from "../motion.tab.types";
import type { MotionPresetDefinition } from "../motion.types";
import { useMotionClips } from "./clips.hook";
import { ConvertButton } from "./ConvertButton";
import { useFocusAfter } from "./focus.hook";
import { KeysCard } from "./KeysCard";
import { KeysQuestion } from "./KeysQuestion";
import { useMotionEdit } from "./motion.edit.hook";
import { useAddPart } from "./part.add.hook";
import { PartHead } from "./PartHead";
import { PartNotes } from "./PartNotes";
import { useClipPicture } from "./picture.hook";
import { PresetGrid } from "./PresetGrid";
import { SECTIONS } from "./sections";
import { StoryCards } from "./StoryCards";
import { MotionTabContext } from "./tab.context";

/** The Animation tab: how the selected clips enter, stay and leave, and the settings of the one picked. */
export function MotionTab({ context }: { context: InspectorContext }) {
  const clips = useMotionClips(context);
  const [first] = clips;
  return first ? <ClipsMotion clips={clips} first={first} /> : null;
}

function ClipsMotion({ clips, first }: { clips: readonly Clip[]; first: Clip }) {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const state = useStore(project.api, (s) => s);
  const animation = useModule(animationRef);
  const motion = useModule(motionRef);
  const part = useStore(motion.view, (s) => s.part);
  const made = useStore(motion.view, (s) => s.made);
  const choosing = useStore(motion.view, (s) => s.choosing);
  const box = useFocusAfter(choosing, made);
  const picture = useClipPicture(first);
  const tab = useMemo<MotionTabValue>(
    () => ({ part, clip: first, picture }),
    [first, part, picture],
  );

  const subject = useMemo(() => subjectOf(motion, clips, part), [clips, motion, part]);
  const edit = useMotionEdit(clips, part);
  const { add, asked, dismiss } = useAddPart();

  const keyedIn = useCallback(
    (one: MotionPart) => keyedFields(animation, state, clips, one, made),
    [animation, clips, made, state],
  );
  const keyed = subject ? [] : keyedIn(part);
  const having = subject?.having ?? [];

  const isReplaced = (clip: Clip) => part !== "loop" && isJoined(state, clip, part);

  const pick = (preset: MotionPresetDefinition | null) => {
    const on = clips.every((clip) => clip.motion?.[part]?.preset === preset?.id);
    if (preset && !on) return add(clips, part, { preset: preset.id }, preset.name);
    motion.view.setState({ choosing: false });
    if (on) return;
    void bus.run(setMotion, { clipIds: having.map(({ id }) => id), part, preset: null });
  };
  const mirror = (to: MotionPart) => {
    if (!subject?.preset) return;
    const { options, add: added, blur, origin, duration, ease } = subject.block as EdgeBlock;
    // The preset's own curve has a pair for the other side; one a person chose goes along.
    const chosen = hasOwnEase(motion.find, subject.block, part) ? undefined : ease;
    add(
      having,
      to,
      {
        preset: subject.preset.id,
        options,
        add: added,
        blur,
        origin,
        duration,
        ease: chosen,
        delay: 0,
      },
      subject.preset.name,
    );
  };

  return (
    <MotionTabContext value={tab}>
      <div
        ref={box}
        className="flex flex-col gap-3 border-b border-dashed border-border-strong px-3 pb-3 pt-3.5"
      >
        <StoryCards clips={clips} keyed={(one) => keyedIn(one).length > 0} />
        {choosing ? (
          <PresetGrid part={part} clips={clips} onPick={pick} />
        ) : keyed.length > 0 ? (
          <KeysCard part={part} fields={keyed} />
        ) : (
          <>
            <PartHead part={part} subject={subject} edit={edit} onMirror={mirror} />
            <PartNotes
              joined={having.some(isReplaced)}
              keyed={having.some((clip) => meeting(animation, state, clip, part) !== undefined)}
              shortened={shortenedTo(
                having.filter((clip) => !isReplaced(clip)),
                part,
              )}
            />
          </>
        )}
      </div>
      {!choosing &&
        subject &&
        SECTIONS.filter(({ shows }) => shows(subject)).map(({ id, title, component: Section }) => (
          <InspectorSection key={`${id}:${edit.key}`} title={title} foldKey={`motion.${id}`}>
            <Section
              subject={subject}
              edit={edit}
              onAdd={(change, adding) => add(subject.having, part, change, adding)}
            />
          </InspectorSection>
        ))}
      {!choosing && subject && <ConvertButton subject={subject} />}
      {asked && <KeysQuestion asked={asked} onCancel={dismiss} />}
    </MotionTabContext>
  );
}
