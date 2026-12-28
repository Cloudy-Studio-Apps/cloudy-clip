import { Spline, Trash2, Unlink } from "lucide-react";
import { useMemo } from "react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { KeyDiamond } from "@/modules/keyframe";
import { previewRef } from "@/modules/preview";
import { projectRef, type Clip } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { cn, ContextMenu } from "@/ui";
import { barOf, lastsText } from "../logic/bar";
import { removePaths } from "../path.commands";
import { pathConfig } from "../path.config";
import { detachPath } from "../path.follow.commands";
import { pathRef } from "../path.ref";
import type { BarGrip } from "../path.bar.types";
import { useBarDrag } from "./bar.drag.hook";
import { barEnds, percent } from "./bar.paint";

const { height, endWidth } = pathConfig.bar;

/**
 * The row under a clip that follows a path: a thin line while it waits, and a bar while it travels,
 * with a drawing of the trip, the path's name, how long it lasts, its marks and its laps. Drag the
 * bar, an end or a mark; a right click stops following or deletes the path. A cut clip shows what
 * falls inside it. Without two Progress keys there is only the line and the name.
 */
export function PathBar({ clip }: { clip: Clip }) {
  const { bus } = useKernel();
  const { ui } = useModule(pathRef);
  const { playback } = useModule(previewRef);
  const timeline = useModule(timelineRef);
  const startDrag = useBarDrag();
  const pathId = clip.follow?.pathId ?? "";
  const name = useStore(useModule(projectRef).store.api, (s) => s.paths?.[pathId]?.name);
  const selected = useStore(ui, (s) => s.selected?.clipId === clip.id);
  const selectedMark = useStore(ui, (s) => s.selectedMark);
  const bar = useMemo(() => barOf(clip), [clip]);

  const select = (mark: string | null) => {
    // First: a new selection lets go of the bar (`keepBarSelection`).
    timeline.selectClip(clip.id);
    ui.setState({ selected: { pathId, clipId: clip.id }, selectedMark: mark });
  };
  const press = (grip: BarGrip) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    select(typeof grip === "object" ? grip.mark : null);
    startDrag(e.nativeEvent, clip, grip);
  };
  const handles = bar && [
    { id: "leaves", at: 0, title: "Leaves", grip: "leaves" as const },
    { id: "arrives", at: 1, title: "Arrives", grip: "arrives" as const },
    ...bar.marks.map(({ id, at, place }) => ({
      id,
      at,
      title: `Passes here at ${Math.round(place * 100)} %`,
      grip: { mark: id },
    })),
  ];

  return (
    <ContextMenu
      items={() => {
        select(null);
        const at = playback.getTime();
        return [
          {
            label: "Stop following",
            icon: Unlink,
            onSelect: () => void bus.run(detachPath, { clipIds: [clip.id], at }),
          },
          {
            label: "Delete path",
            icon: Trash2,
            group: "delete",
            destructive: true,
            onSelect: () => void bus.run(removePaths, { pathIds: [pathId], at }),
          },
        ];
      }}
    >
      <div
        data-path-bar={clip.id}
        className="pointer-events-none absolute inset-0 select-none text-2xs text-primary-soft-foreground"
        style={bar ? barEnds(clip, bar) : undefined}
      >
        <div className="absolute inset-x-0 top-1/2 border-t border-border-strong" />
        {!bar && (
          <div
            title="It has no trip: it stands at one place of the path"
            className={cn(
              "pointer-events-auto absolute inset-y-px left-0 flex max-w-full cursor-pointer items-center gap-1 rounded-xs border border-primary bg-primary-soft px-1",
              selected && "shadow-[inset_0_0_0_1px_var(--primary)]",
            )}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              select(null);
            }}
          >
            <Spline aria-hidden className="size-3 shrink-0" />
            <span className="min-w-0 truncate">{name}</span>
          </div>
        )}
        {bar && (
          <div className="absolute inset-0 overflow-hidden">
            <div
              title="When it travels. Drag to move it, drag an end to change its time"
              className={cn(
                "pointer-events-auto absolute inset-y-px left-(--leaves) right-[calc(100%-var(--arrives))] cursor-grab rounded-xs border border-primary bg-primary-soft",
                selected && "shadow-[inset_0_0_0_1px_var(--primary)]",
              )}
              onPointerDown={press("trip")}
            >
              <svg
                aria-hidden
                viewBox={`0 0 ${bar.steps} ${height}`}
                preserveAspectRatio="none"
                className="absolute inset-0 size-full"
              >
                <path data-bar-drawing d={bar.drawing} className="fill-primary/25" />
              </svg>
              {bar.laps.map((at, i) => (
                <div
                  key={i}
                  data-lap
                  className="absolute inset-y-0 border-l border-primary"
                  style={{ left: percent(at) }}
                />
              ))}
            </div>
            {/* The part of the trip inside the clip, so a cut one still says its name. */}
            <div className="absolute inset-y-0 left-[max(0%,var(--leaves))] right-[max(0%,calc(100%-var(--arrives)))] overflow-hidden">
              <div className="flex h-full items-center gap-1 px-3.5">
                <Spline aria-hidden className="size-3 shrink-0" />
                <span className="min-w-0 truncate">{name}</span>
                <span data-bar-lasts className="ml-auto shrink-0 text-foreground">
                  {lastsText(bar, clip.follow?.laps ?? 1)}
                </span>
              </div>
            </div>
          </div>
        )}
        {handles && (
          // Clipped to the clip, but for the half of a diamond that stands on its edge.
          <div className="absolute inset-0" style={{ clipPath: `inset(0 ${-endWidth / 2}px)` }}>
            <div className="absolute inset-y-0 left-(--leaves) right-[calc(100%-var(--arrives))]">
              {handles.map(({ id, at, title, grip }) => (
                <div
                  key={id}
                  data-mark={typeof grip === "object" ? id : undefined}
                  title={title}
                  className="pointer-events-auto absolute inset-y-0 cursor-ew-resize"
                  style={{ left: percent(at), width: endWidth, marginLeft: -endWidth / 2 }}
                  onPointerDown={press(grip)}
                >
                  <div className="pointer-events-none">
                    <KeyDiamond
                      x={endWidth / 2}
                      y={height / 2}
                      selected={selected && id === selectedMark}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ContextMenu>
  );
}
