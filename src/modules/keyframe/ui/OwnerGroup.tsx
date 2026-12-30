import { ChevronDown, ChevronRight } from "lucide-react";
import { createElement, useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { timeToPx } from "@/modules/timeline";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { PanelActions } from "../keyframe.actions.types";
import type { KeyMenus, PanelOwner, PanelWindow } from "../keyframe.types";
import { keysAtTime, refId, rowId } from "../logic/picking";
import { keysInWindow, ownerEnd, summaryTimes } from "../logic/range";
import { AddFieldButton } from "./AddFieldButton";
import { KeyDiamond } from "./KeyDiamond";
import { SCROLLED } from "./KeyBand";
import { useOwnerDisplay } from "./owner.hook";
import { PropertyRow } from "./PropertyRow";

interface OwnerGroupProps {
  entry: PanelOwner;
  scale: PanelWindow;
  menus: KeyMenus;
  actions: PanelActions;
  selectedIds: ReadonlySet<string>;
  /** The place of each row in the list (`rowSlots`), and the rows whose curve is drawn, by `rowId`. */
  slots: ReadonlyMap<string, number>;
  drawn: ReadonlySet<string>;
  /** Curves: the rows keep their headers and the graph draws the keys. */
  headersOnly?: boolean;
}

/**
 * An owner of keys in the panel: a fold arrow, its name, + Add and a summary band, then a row per
 * animated field, or one saying nothing moves yet.
 */
export function OwnerGroup({
  entry,
  scale,
  menus,
  actions,
  selectedIds,
  slots,
  drawn,
  headersOnly,
}: OwnerGroupProps) {
  const { owner, fields } = entry;
  const { view } = useModule(keyframeRef);
  const folded = useStore(view, (s) => s.folded.includes(owner.id));
  const { name, icon } = useOwnerDisplay(owner);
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
        data-key-header={owner.id}
        // Stays while its rows scroll, over their keys; the next owner's slides over it.
        className="sticky top-0 z-10 flex border-b border-border bg-surface"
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
              {times.map(({ time, inside }) => (
                <KeyDiamond
                  key={time}
                  summary
                  summaryKey={`${owner.id}|${time}`}
                  selected={keysAtTime(owner, time).every((ref) => selectedIds.has(refId(ref)))}
                  x={timeToPx(time, pxPerSecond)}
                  outside={!inside}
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
          const id = rowId(owner.id, field.path);
          return track ? (
            <PropertyRow
              key={field.path}
              owner={owner}
              field={field}
              track={track}
              scale={scale}
              menus={menus}
              actions={actions}
              selectedIds={selectedIds}
              slot={slots.get(id)!}
              drawn={drawn.has(id)}
              headersOnly={headersOnly}
            />
          ) : null;
        })}
    </>
  );
}
