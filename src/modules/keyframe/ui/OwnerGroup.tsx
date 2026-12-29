import { ChevronDown, ChevronRight } from "lucide-react";
import { createElement, useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { elementRef } from "@/modules/element";
import { projectRef, type ProjectState } from "@/modules/project";
import { timeToPx } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { KeyMenus, PanelOwner, PanelWindow } from "../keyframe.types";
import { keysAtTime, refId } from "../logic/picking";
import { keysInWindow, ownerEnd, summaryTimes } from "../logic/range";
import { AddFieldButton } from "./AddFieldButton";
import { KeyDiamond } from "./KeyDiamond";
import { SCROLLED } from "./KeyBand";
import { PropertyRow } from "./PropertyRow";

interface OwnerGroupProps {
  entry: PanelOwner;
  scale: PanelWindow;
  menus: KeyMenus;
  selectedIds: ReadonlySet<string>;
  /** Curves: the rows keep their headers and the graph draws the keys. */
  headersOnly?: boolean;
}

/**
 * An owner of keys in the panel: a fold arrow, its name, + Add and a summary band, then a row per
 * animated field, or one saying nothing moves yet.
 */
export function OwnerGroup({ entry, scale, menus, selectedIds, headersOnly }: OwnerGroupProps) {
  const { owner, fields } = entry;
  const { view } = useModule(keyframeRef);
  const elements = useModule(elementRef);
  const project = useModule(projectRef).store;
  const folded = useStore(view, (s) => s.folded.includes(owner.id));
  // A clip is named by its element, with its icon: a linked picture and sound share a name.
  const display = (s: ProjectState) => {
    const clip = s.clips[owner.id];
    if (!clip) return undefined;
    const context = { project: s, track: s.tracks[clip.trackId] };
    return elements.get(clip.kind)?.definition.display(clip, context);
  };
  const name = useStore(project.api, (s) => display(s)?.label ?? owner.label ?? owner.kind);
  const icon = useStore(project.api, (s) => display(s)?.icon);
  const { pxPerSecond, from, to } = scale;
  const times = useMemo(
    () =>
      summaryTimes(
        fields.flatMap(({ path }) => {
          const track = owner.animation[path];
          return track ? keysInWindow(track, owner, from, to) : [];
        }),
      ),
    [fields, owner, from, to],
  );
  const Arrow = folded ? ChevronRight : ChevronDown;

  return (
    <>
      <div
        className="flex border-b border-border bg-surface"
        style={{ height: keyframeConfig.panel.groupHeight }}
      >
        <div
          className="flex shrink-0 items-center border-r-[1.5px] border-border-strong pr-1"
          style={{ width: keyframeConfig.panel.headerWidth }}
        >
          <button
            type="button"
            onClick={() =>
              view.setState((s) => ({
                folded: s.folded.includes(owner.id)
                  ? s.folded.filter((id) => id !== owner.id)
                  : [...s.folded, owner.id],
              }))
            }
            className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1 px-2 text-left font-hand text-sm font-bold text-muted-foreground hover:text-foreground"
          >
            <Arrow className="size-3 shrink-0" />
            {icon &&
              createElement(icon, {
                "aria-hidden": true,
                className: "size-3 shrink-0 text-subtle-foreground",
              })}
            <span className="truncate">{name}</span>
          </button>
          <AddFieldButton owner={owner} />
        </div>
        {!headersOnly && (
          <div className="relative min-w-0 flex-1 overflow-hidden">
            <div data-key-plane className="absolute inset-0 will-change-transform" style={SCROLLED}>
              {owner.kind === "clip" && (
                <i
                  className="absolute inset-y-[5px] bg-primary-soft/40 shadow-[inset_0_0_0_1px_var(--border-strong)]"
                  style={{
                    left: timeToPx(owner.start, pxPerSecond),
                    width: timeToPx(ownerEnd(owner) - owner.start, pxPerSecond),
                  }}
                />
              )}
              {times.map((time) => (
                <KeyDiamond
                  key={time}
                  summary
                  summaryKey={`${owner.id}|${time}`}
                  selected={keysAtTime(owner, time).every((ref) => selectedIds.has(refId(ref)))}
                  x={timeToPx(time, pxPerSecond)}
                  title={`Every key of ${owner.label ?? "this clip"} at this time`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      {!folded && fields.length === 0 && (
        <div
          className="flex border-b border-border text-sm text-subtle-foreground"
          style={{ height: keyframeConfig.panel.rowHeight }}
        >
          <div
            className="flex shrink-0 items-center border-r-[1.5px] border-border-strong bg-muted px-2"
            style={{ width: keyframeConfig.panel.headerWidth }}
          >
            Nothing moves yet
          </div>
          {!headersOnly && (
            <div className="flex min-w-0 flex-1 items-center px-3">
              <span className="truncate">Press + Add to animate this clip</span>
            </div>
          )}
        </div>
      )}
      {!folded &&
        fields.map((field) => {
          const track = owner.animation[field.path];
          return track ? (
            <PropertyRow
              key={field.path}
              owner={owner}
              field={field}
              track={track}
              scale={scale}
              menus={menus}
              selectedIds={selectedIds}
              headersOnly={headersOnly}
            />
          ) : null;
        })}
    </>
  );
}
