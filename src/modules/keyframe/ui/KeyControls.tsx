import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useKernel, useModule, type Micros } from "@/core";
import { animationRef } from "@/modules/animation";
import { previewRef, seek } from "@/modules/preview";
import {
  clampToClip,
  contentTime,
  projectRef,
  timeOfContent,
  type Clip,
  type Keyframe,
} from "@/modules/project";
import { IconButton } from "@/ui";
import { removeKeys, setKeys } from "../keyframe.edit.commands";
import type { KeyState } from "../keyframe.types";

/**
 * Whether a key sits on the frame at `time`. Times round, so through a ramp a jump to a key can
 * land a little off its content time; the same frame is the same timeline time too.
 */
function onFrame(clip: Clip, key: Keyframe, time: Micros): boolean {
  const at = clampToClip(clip, time);
  return key.t === contentTime(clip, at) || timeOfContent(clip, key.t) === at;
}

/** What the controls act on: a clip and the paths of one row. */
interface KeyControlsProps {
  ownerId: string;
  paths: readonly string[];
  disabled?: boolean;
}

/**
 * The diamond and the two arrows at the end of a row: add or remove keys at the playhead, jump
 * between keys. The inspector's rows and the keyframe panel's rows both draw it.
 */
export function KeyControls({ ownerId, paths, disabled = false }: KeyControlsProps) {
  const { bus } = useKernel();
  const { playback } = useModule(previewRef);
  const animation = useModule(animationRef);
  const project = useModule(projectRef).store;
  const clip = useStore(project.api, (s) => s.clips[ownerId]);
  const keyed = useMemo(() => {
    if (!clip) return [];
    const owner = animation.owner(project.getState(), clip.id);
    return owner ? paths.filter((path) => animation.field(owner, path)) : [];
  }, [clip, animation, project, paths]);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || !clip || keyed.length === 0) return;
    const row = el.closest<HTMLElement>("[data-field-row]");
    const update = () => {
      const time = playback.getTime();
      const tracks = keyed.flatMap((p) => clip.animation?.[p] ?? []);
      const state: KeyState =
        tracks.length === 0
          ? "off"
          : tracks.some((t) => t.keys.some((k) => onFrame(clip, k, time)))
            ? "on-key"
            : "animated";
      el.dataset.state = state;
      if (row) row.dataset.keyState = state;
      const times = tracks.flatMap((t) => t.keys.map((k) => timeOfContent(clip, k.t)));
      const before = el.querySelector<HTMLButtonElement>("[data-dir=prev]");
      const after = el.querySelector<HTMLButtonElement>("[data-dir=next]");
      if (before) before.disabled = disabled || !times.some((t) => t < time);
      if (after) after.disabled = disabled || !times.some((t) => t > time);
    };
    const off = playback.onTime(update);
    return () => {
      off();
      if (row) delete row.dataset.keyState;
    };
  }, [clip, keyed, playback, disabled]);

  if (!clip || keyed.length === 0) return null;

  const toggle = async () => {
    const time = playback.getTime();
    const here = keyed.flatMap((path) =>
      (clip.animation?.[path]?.keys ?? [])
        .filter((k) => onFrame(clip, k, time))
        .map((k) => ({ ownerId: clip.id, path, keyId: k.id })),
    );
    if (here.length > 0) {
      await bus.run(removeKeys, { keys: here });
      return;
    }
    await bus.run(setKeys, { ownerId: clip.id, paths: keyed, at: time });
  };
  const jump = (dir: "prev" | "next") => {
    const time = playback.getTime();
    const times = keyed.flatMap((p) =>
      (clip.animation?.[p]?.keys ?? []).map((k) => timeOfContent(clip, k.t)),
    );
    const target =
      dir === "prev"
        ? Math.max(...times.filter((t) => t < time))
        : Math.min(...times.filter((t) => t > time));
    if (Number.isFinite(target)) void bus.run(seek, { time: target });
  };
  const small = "!size-[18px] [&_svg]:!size-3";
  return (
    <div ref={root} data-state="off" className="group/key flex shrink-0 items-center">
      <IconButton
        label="Previous keyframe"
        data-dir="prev"
        disabled
        className={small}
        onClick={() => jump("prev")}
      >
        <ChevronLeft />
      </IconButton>
      <IconButton
        label="Keyframe"
        disabled={disabled}
        className={small}
        onClick={() => void toggle()}
      >
        <span className="size-2 rotate-45 border-[1.5px] border-subtle-foreground group-data-[state=animated]/key:border-on group-data-[state=on-key]/key:border-mark group-data-[state=on-key]/key:bg-mark" />
      </IconButton>
      <IconButton
        label="Next keyframe"
        data-dir="next"
        disabled
        className={small}
        onClick={() => jump("next")}
      >
        <ChevronRight />
      </IconButton>
    </div>
  );
}
