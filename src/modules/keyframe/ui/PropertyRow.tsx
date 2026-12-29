import { Repeat } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { clampToOwner, type KeyField, type KeyOwner } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { trackValue, type KeyTrack } from "@/modules/project";
import { cn, ContextMenu, type MenuPoint } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { KeyMenus, PanelWindow } from "../keyframe.types";
import type { ValueCellHandle } from "../keyframe.cell.types";
import { KeyBand } from "./KeyBand";
import { parseRef, refId } from "../logic/picking";
import { KeyControls } from "./KeyControls";
import { ValueCell } from "./ValueCell";
import { useValueEdit } from "./value.edit.hook";

interface PropertyRowProps {
  owner: KeyOwner;
  field: KeyField;
  track: KeyTrack;
  scale: PanelWindow;
  menus: KeyMenus;
  selectedIds: ReadonlySet<string>;
  /** Curves: no band, the graph draws the keys. */
  headersOnly?: boolean;
}

/**
 * One animated field of an owner: swatch, name, value at the playhead, previous key, diamond and
 * next key on the left, and its keys along the timeline on the right.
 */
export function PropertyRow({
  owner,
  field,
  track,
  scale,
  menus,
  selectedIds,
  headersOnly,
}: PropertyRowProps) {
  const { playback } = useModule(previewRef);
  const { view } = useModule(keyframeRef);
  const id = `${owner.id}:${field.path}`;
  const loop = keyframeConfig.loops.find((l) => l.id === (track.after ?? track.before));
  const primary = useStore(view, (s) => s.primary === id);
  const shown = useStore(view, (s) => s.shown.includes(id));
  const paths = useMemo(() => [field.path], [field.path]);
  const cell = useRef<ValueCellHandle>(null);
  const edit = useValueEdit(owner, field);

  // A right click on a key opens the selection's menu (taking the key in first); elsewhere, the row's.
  const items = (point: MenuPoint) => {
    const { clientX, clientY } = point;
    const hit = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-key-ref]");
    const ref = hit ? parseRef(hit.dataset.keyRef ?? "") : undefined;
    if (!ref) return menus.row(owner, field);
    if (!view.getState().selection.some((s) => refId(s) === refId(ref))) {
      view.setState({ selection: [ref], focused: true });
    }
    return menus.selection(point);
  };

  // Off the row's own track: `owner.read` builds the whole animated clip, too slow per row.
  const valueNow = useCallback(
    () => trackValue(track, owner.toKeyTime(clampToOwner(owner, playback.getTime()))),
    [owner, track, playback],
  );
  useEffect(() => playback.onTime(() => cell.current?.show(valueNow())), [playback, valueNow]);

  return (
    <ContextMenu items={items}>
      <div
        className={cn("flex border-b border-border", primary && "bg-accent-soft")}
        style={{ height: keyframeConfig.panel.rowHeight }}
      >
        <div
          data-field-row={id}
          onClick={(e) => {
            // The diamond and arrows only make the row primary; the rest of the row also shows or hides its curve.
            const onButton = e.target instanceof Element && e.target.closest("button") !== null;
            view.setState((s) => ({
              primary: id,
              shown:
                onButton || track.blend !== "number"
                  ? s.shown
                  : s.shown.includes(id)
                    ? s.shown.filter((x) => x !== id)
                    : [...s.shown, id],
            }));
          }}
          className={cn(
            "group/cell grid shrink-0 cursor-pointer grid-cols-[10px_minmax(0,1fr)_auto_auto] items-center gap-1 border-r-[1.5px] border-border-strong pl-2 pr-1 text-sm",
            primary
              ? "text-foreground shadow-[inset_2px_0_0_var(--on)]"
              : "bg-muted text-muted-foreground hover:text-foreground",
          )}
          style={{
            width: keyframeConfig.panel.headerWidth,
            // Scrolled into view, it stops under its owner's header.
            scrollMarginTop: keyframeConfig.panel.groupHeight,
          }}
        >
          <i className={cn("h-0.5 w-2", shown ? "bg-on" : "bg-subtle-foreground")} />
          <span className="flex items-center gap-1 truncate">
            <span className="truncate" title={field.label}>
              {field.label}
            </span>
            {loop && "says" in loop && (
              <Repeat aria-label={loop.says} className="size-3 shrink-0 text-on" />
            )}
          </span>
          <span
            style={{ width: keyframeConfig.panel.valueWidth }}
            // What opens from the cell is drawn elsewhere, but its events come through here too.
            onPointerDown={() => view.setState({ primary: id })}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => {
              if (!e.currentTarget.contains(e.target as Node)) e.stopPropagation();
            }}
          >
            <ValueCell
              ref={cell}
              field={field}
              value={valueNow()}
              onStart={edit.start}
              onLive={edit.live}
              onCommit={edit.commit}
              onCancel={edit.cancel}
            />
          </span>
          <KeyControls ownerId={owner.id} paths={paths} />
        </div>
        {!headersOnly && (
          <div className="relative min-w-0 flex-1 overflow-hidden">
            <KeyBand
              owner={owner}
              path={field.path}
              track={track}
              scale={scale}
              selectedIds={selectedIds}
            />
          </div>
        )}
      </div>
    </ContextMenu>
  );
}
