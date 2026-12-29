import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useKernel, useModule, type Micros } from "@/core";
import { animationRef, clampToOwner, type KeyOwner } from "@/modules/animation";
import { previewRef, seek } from "@/modules/preview";
import { nearestFrame, type Keyframe } from "@/modules/project";
import { IconButton } from "@/ui";
import { removeKeys, setKeys } from "../keyframe.edit.commands";
import type { KeyJump, KeyState } from "../keyframe.types";
import { keyTimes, neighborTime } from "../logic/neighbor";
import { useOwner } from "./owner.hook";

/**
 * Whether a key sits on the frame at `time`: both have the same nearest frame. A key may sit between
 * two (a freely placed one, the last microsecond of a clip, a rounded jump through a ramp).
 */
function onFrame(owner: KeyOwner, key: Keyframe, time: Micros): boolean {
  const frame = (at: Micros) => nearestFrame(at, owner.fps);
  return frame(owner.toTimeline(key.t)) === frame(clampToOwner(owner, time));
}

/** What the controls act on: an owner of keys and the paths of one row. */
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
  const owner = useOwner(ownerId);
  const keyed = useMemo(
    () => (owner ? paths.filter((path) => animation.field(owner, path)) : []),
    [owner, animation, paths],
  );
  const root = useRef<HTMLDivElement>(null);

  // Before the paint, so an arrow with no key that way never shows enabled.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !owner || keyed.length === 0) return;
    const row = el.closest<HTMLElement>("[data-field-row]");
    const tracks = keyed.flatMap((p) => owner.animation[p] ?? []);
    const times = keyTimes(owner, keyed);
    const update = () => {
      const time = playback.getTime();
      const state: KeyState =
        tracks.length === 0
          ? "off"
          : tracks.some((t) => t.keys.some((k) => onFrame(owner, k, time)))
            ? "on-key"
            : "animated";
      el.dataset.state = state;
      if (row) row.dataset.keyState = state;
      const before = el.querySelector<HTMLButtonElement>("[data-dir=prev]");
      const after = el.querySelector<HTMLButtonElement>("[data-dir=next]");
      if (before) before.disabled = disabled || neighborTime(times, time, "prev") === undefined;
      if (after) after.disabled = disabled || neighborTime(times, time, "next") === undefined;
    };
    const off = playback.onTime(update);
    return () => {
      off();
      if (row) delete row.dataset.keyState;
    };
  }, [owner, keyed, playback, disabled]);

  if (!owner || keyed.length === 0) return null;

  const toggle = async () => {
    const time = playback.getTime();
    const here = keyed.flatMap((path) =>
      (owner.animation[path]?.keys ?? [])
        .filter((k) => onFrame(owner, k, time))
        .map((k) => ({ ownerId, path, keyId: k.id })),
    );
    if (here.length > 0) {
      await bus.run(removeKeys, { keys: here });
      return;
    }
    await bus.run(setKeys, { ownerId, paths: keyed, at: time });
  };
  const jump = (dir: KeyJump) => {
    const time = neighborTime(keyTimes(owner, keyed), playback.getTime(), dir);
    if (time !== undefined) void bus.run(seek, { time });
  };
  const small = "!size-[18px] [&_svg]:!size-3";
  // The arrows get no `disabled` here: the clock sets it on the element (rule 24), and React would
  // drop the clicks of a button it holds as disabled.
  return (
    <div ref={root} data-state="off" className="group/key flex shrink-0 items-center">
      <IconButton
        label="Previous keyframe"
        data-dir="prev"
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
        className={small}
        onClick={() => jump("next")}
      >
        <ChevronRight />
      </IconButton>
    </div>
  );
}
