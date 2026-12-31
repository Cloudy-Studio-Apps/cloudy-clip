import { useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { projectRef, useOpenFormat, KEY_PATHS } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { setKeyValues } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import { motionPath } from "../logic/motion";
import { refId } from "../logic/picking";
import type { FramePoint, MotionPathShape } from "../keyframe.graph.types";
import { startMotionDrag } from "./motion.gesture";
import { MovementLine } from "./MovementLine";
import { keyframeConfig } from "../keyframe.config";

/**
 * The selected clip's position path over the preview frame, with a diamond at each key time that
 * can be dragged. DOM only, so it never reaches a capture or an export.
 */
export function MotionPath() {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const project = useModule(projectRef).store;
  const timeline = useModule(timelineRef);
  const format = useOpenFormat();
  const frameRef = useRef<HTMLDivElement>(null);
  const open = useStore(view, (s) => s.mode !== "normal" && s.motionPath);
  const clips = useStore(project.api, (s) => s.clips);
  const selection = useStore(timeline.view, (s) => s.selection);

  const shape: MotionPathShape | undefined = useMemo(() => {
    if (!open) return undefined;
    const animated = selection.flatMap((id) => {
      const clip = clips[id];
      return clip?.animation?.[KEY_PATHS.x] || clip?.animation?.[KEY_PATHS.y] ? [clip] : [];
    });
    const [only] = animated;
    // A clip on a motion path shows that path (the path module's overlay), not its X/Y offsets.
    if (only?.follow?.pathId) return undefined;
    // Turn and tilt leave the pivot where it is on screen; depth moves it off this flat path.
    const { in: enter, loop, out } = only?.motion ?? {};
    const hasDepth =
      only?.space?.depth ||
      only?.animation?.[KEY_PATHS.depth] ||
      [enter, loop, out].some((block) => block?.channels.some(({ field }) => field === "depth"));
    if (hasDepth) return undefined;
    return animated.length === 1 && only
      ? motionPath(only, format, keyframeConfig.motionPath.samples)
      : undefined;
  }, [open, clips, selection, format]);

  if (!shape || shape.points.length === 0) return null;
  const percent = (p: FramePoint) => ({
    left: `${(p.x / format.width) * 100}%`,
    top: `${(p.y / format.height) * 100}%`,
  });

  const center = { x: format.width / 2, y: format.height / 2 };
  const line = `M${shape.points.map((p) => `${p.x - center.x},${p.y - center.y}`).join("L")}`;

  const onDown = (e: React.PointerEvent<HTMLElement>, key: MotionPathShape["keys"][number]) => {
    const frame = frameRef.current;
    if (e.button !== 0 || !frame) return;
    e.preventDefault();
    e.stopPropagation();
    const diamond = e.currentTarget;
    view.setState({ selection: key.ref });
    startMotionDrag({
      event: e.nativeEvent,
      frame,
      size: format,
      diamond,
      at: key.at,
      axes: {
        x: key.ref.some((ref) => ref.path === KEY_PATHS.x),
        y: key.ref.some((ref) => ref.path === KEY_PATHS.y),
      },
      onDrop(delta) {
        const keys = key.ref.map((ref) => ({
          ...ref,
          offset: ref.path === KEY_PATHS.x ? delta.x : delta.y,
        }));
        void bus.run(setKeyValues, { keys }).then((result) => {
          if (result.ok) return;
          const spot = percent(key.at);
          diamond.style.left = spot.left;
          diamond.style.top = spot.top;
        });
      },
    });
  };

  return (
    <div ref={frameRef} className="pointer-events-none absolute inset-0">
      <MovementLine d={line} format={format} />
      {shape.keys.map((key) => (
        <i
          key={key.ref.map(refId).join(",")}
          data-motion-key
          title="Drag to move this key"
          className="pointer-events-auto absolute -ml-[5px] -mt-[5px] block size-2.5 rotate-45 cursor-move bg-primary shadow-[0_0_0_1px_var(--background)]"
          style={percent(key.at)}
          onPointerDown={(e) => onDown(e, key)}
        />
      ))}
    </div>
  );
}
