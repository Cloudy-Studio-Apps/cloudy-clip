import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { MICROS_PER_SECOND, useKernel, useModule, type Micros } from "@/core";
import { animationRef } from "@/modules/animation";
import { elementRef } from "@/modules/element";
import { FieldRow } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { projectRef, type ClipId, type ProjectState } from "@/modules/project";
import { SliderField } from "@/ui";
import { clipName } from "../logic/clips";
import { delayNote } from "../logic/delay.note";
import { seat } from "../logic/followers";
import { delayOf, outOfPlace, spaced } from "../logic/spacing";
import type { BarPart, BarsPreview } from "../path.bar.types";
import { pathConfig } from "../path.config";
import { spacePath } from "../path.trip.commands";
import { barParts, barsPreview, picturePreview } from "./bars.preview";

const { slider, most, step } = pathConfig.delay;
const seconds = (time: Micros) => time / MICROS_PER_SECOND;
const micros = (value: number) => Math.round(value * MICROS_PER_SECOND);

/** A slide in progress: the project it began with, and the bars and pictures it moves. */
interface Sliding {
  state: ProjectState;
  parts: BarPart[];
  bars: BarsPreview;
}

/**
 * How long after the one before each follower leaves. Sliding it moves the bars and pictures without
 * saving, release sends one `path.space`, and Escape puts everything back. A line under it says how
 * they leave.
 */
export function DelayRow({ pathId }: { pathId: string }) {
  const { bus } = useKernel();
  const animation = useModule(animationRef);
  const elements = useModule(elementRef);
  const { playback, previewProps } = useModule(previewRef);
  const project = useModule(projectRef).store.api;
  const state = useStore(project);
  const note = useRef<HTMLParagraphElement>(null);
  const sliding = useRef<Sliding | null>(null);

  const names = (now: ProjectState, ids: readonly ClipId[]) =>
    ids.map((id) => clipName(elements, now, now.clips[id]!));
  const noteOf = (now: ProjectState) => {
    const odd = outOfPlace(now, pathId);
    const short = odd.filter((one) => one.short).map((one) => one.clipId);
    const delay = delayOf(now, now.paths?.[pathId]);
    return delayNote(delay, names(now, short), odd.length > short.length);
  };
  const write = (text: string) => {
    if (note.current) note.current.textContent = text;
  };
  /** Puts the bars and the line back, and gives the preview whose pictures are still to clear. */
  const stop = () => {
    const bars = sliding.current?.bars;
    sliding.current = null;
    const now = project.getState();
    bars?.putBack(now.clips);
    write(noteOf(now));
    return bars;
  };
  const cancel = () => stop()?.clear();
  useEffect(
    () => () => {
      sliding.current?.bars.putBack(project.getState().clips);
      sliding.current?.bars.clear();
    },
    [project],
  );

  const input = (value: number) => {
    const now = project.getState();
    const path = now.paths?.[pathId];
    if (!path) return;
    // Changed under the slide (an agent, undo): it begins again from how things are now.
    if (sliding.current && sliding.current.state !== now) cancel();
    const places = spaced(now, path, micros(value));
    if (!sliding.current) {
      const clips = places.flatMap(({ follower }) => follower.clips);
      const parts = barParts(animation, now, clips);
      const bars = barsPreview(document, parts, picturePreview(playback, previewProps));
      sliding.current = { state: now, parts, bars };
    }
    const trips = new Map(
      places.flatMap(({ follower, trip }) => follower.clips.map(({ id }) => [id, trip] as const)),
    );
    const { parts, bars } = sliding.current;
    bars.show(parts.map(({ clip, owner, track }) => seat(owner, track, trips.get(clip.id)!)));
    const late = places.filter((place) => place.short).map((place) => place.follower.clips[0]!.id);
    write(delayNote(micros(value), names(now, late), false));
  };
  const commit = (value: number) => {
    // A press on the thumb that moved nothing keeps the bars put by hand.
    if (!sliding.current) return;
    const bars = stop();
    // The pictures stay where they were left until the command has written it.
    void bus.run(spacePath, { pathId, delay: micros(value) }).finally(bars!.clear);
  };

  return (
    <>
      <FieldRow label="Delay">
        <SliderField
          bare
          label="Delay"
          unit="s"
          min={0}
          max={seconds(slider)}
          most={seconds(most)}
          step={seconds(step)}
          value={seconds(delayOf(state, state.paths?.[pathId]))}
          onInput={input}
          onCommit={commit}
          onCancel={cancel}
        />
      </FieldRow>
      <p ref={note} className="text-xs text-muted-foreground">
        {noteOf(state)}
      </p>
    </>
  );
}
