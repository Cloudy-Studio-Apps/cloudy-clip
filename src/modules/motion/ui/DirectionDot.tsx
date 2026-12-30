import {
  useEffect,
  useMemo,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { useModule } from "@/core";
import { projectRef, type Clip, type ProjectFormat, type Vec2 } from "@/modules/project";
import type { DragEdge } from "@/modules/timeline";
import { pressHandle, toFramePoint } from "@/modules/transform";
import { cn, startDrag } from "@/ui";
import { directionOption, nearestWay, waysOf } from "../logic/trail";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import { useMotionEdit } from "./motion.edit.hook";

interface DirectionDotProps {
  clip: Clip;
  edge: DragEdge;
  format: ProjectFormat;
  /** An element that covers the frame exactly; `--dot-x` and `--dot-y` on it are the dot's place. */
  frame: RefObject<HTMLElement | null>;
  /** It can't be pressed now. */
  off: boolean;
  /** The clip's middle at rest, in output px. */
  restNow(): Vec2 | undefined;
}

/**
 * The red dot at the far end of a part whose preset has a direction: a drag turns it to the nearest of the
 * preset's, live, and the release is one `motion.set`; Escape puts it back, and so does the clip being
 * deselected. The arrow keys turn it too. A handle of the clip's box under it keeps its presses.
 */
export function DirectionDot({ clip, edge, format, frame, off, restNow }: DirectionDotProps) {
  const project = useModule(projectRef).store;
  const presets = useModule(motionRef);
  const clips = useMemo(() => [clip], [clip]);
  const { live } = useMotionEdit(clips, edge);
  const endDrag = useRef<() => void>(null);
  useEffect(() => () => endDrag.current?.(), []);
  const block = clip.motion?.[edge];
  const preset = presets.find(block?.preset ?? "");
  const option = preset && directionOption(preset);
  if (!block || !option) return null;
  const current = String(block.options[option]);
  const { labels, values = [] } = preset.properties[option]!;
  const name = labels?.[current] ?? current;

  const change = (id: string) => ({ options: { [option]: id } });
  const ways = () => waysOf(presets, project.getState(), clip, edge);

  const press = (e: PointerEvent) => {
    const rest = restNow();
    if (e.button !== 0 || !frame.current || !rest) return;
    e.preventDefault();
    e.stopPropagation();
    if (pressHandle(e.nativeEvent)) return;
    const box = frame.current;
    const all = ways();
    let picked = current;
    endDrag.current = startDrag({
      event: e.nativeEvent,
      onMove(_dx, _dy, { clientX, clientY }) {
        const { x, y } = toFramePoint(box, format, clientX, clientY);
        const next = nearestWay(all, { x: x - rest.x, y: y - rest.y }) ?? picked;
        if (next === picked) return;
        picked = next;
        live.input(change(next));
      },
      onEnd: () => (picked === current ? live.cancel() : live.commit(change(picked))),
      onCancel: live.cancel,
    });
  };
  const turn = (e: KeyboardEvent) => {
    const by = motionConfig.trail.turns[e.key];
    if (by === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    // Not the playhead's step.
    e.preventDefault();
    e.stopPropagation();
    const round = ways().sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
    const at = round.findIndex(({ id }) => id === current);
    const next = round.at((at + by) % round.length);
    if (next) live.commit(change(next.id));
  };

  const { side } = motionConfig.parts[edge];
  return (
    <div
      role="slider"
      tabIndex={off ? -1 : 0}
      aria-label={side}
      aria-valuemin={0}
      aria-valuemax={values.length - 1}
      aria-valuenow={values.indexOf(current)}
      aria-valuetext={name}
      title={`${side}: ${name}. Drag to turn it`}
      className={cn(
        "absolute left-(--dot-x) top-(--dot-y) size-4 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-mark active:cursor-grabbing",
        off ? "pointer-events-none" : "pointer-events-auto",
      )}
      onPointerDown={press}
      onKeyDown={turn}
    />
  );
}
