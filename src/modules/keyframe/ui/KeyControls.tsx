import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useKernel, useModule, type Micros } from "@/core";
import { animationRef, clampToOwner, type KeyOwner } from "@/modules/animation";
import { previewRef, seek } from "@/modules/preview";
import type { Keyframe } from "@/modules/project";
import { IconButton } from "@/ui";
import { removeKeys, setKeys } from "../keyframe.edit.commands";
import type { KeyState } from "../keyframe.types";
import { useOwner } from "./owner.hook";

/**
 * Whether a key sits on the frame at `time`. Times round, so through a ramp a jump to a key can
 * land a little off its content time; the same frame is the same timeline time too.
 */
function onFrame(owner: KeyOwner, key: Keyframe, time: Micros): boolean {
  const at = clampToOwner(owner, time);
  return key.t === owner.toKeyTime(at) || owner.toTimeline(key.t) === at;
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
    const update = () => {
      const time = playback.getTime();
      const tracks = keyed.flatMap((p) => owner.animation[p] ?? []);
      const state: KeyState =
        tracks.length === 0
          ? "off"
          : tracks.some((t) => t.keys.some((k) => onFrame(owner, k, time)))
            ? "on-key"
            : "animated";
      el.dataset.state = state;
      if (row) row.dataset.keyState = state;
      const times = tracks.flatMap((t) => t.keys.map((k) => owner.toTimeline(k.t)));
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
  const jump = (dir: "prev" | "next") => {
    const time = playback.getTime();
    const times = keyed.flatMap((p) =>
      (owner.animation[p]?.keys ?? []).map((k) => owner.toTimeline(k.t)),
    );
    const target =
      dir === "prev"
        ? Math.max(...times.filter((t) => t < time))
        : Math.min(...times.filter((t) => t > time));
    if (Number.isFinite(target)) void bus.run(seek, { time: target });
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
