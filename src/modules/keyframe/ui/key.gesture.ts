import { MICROS_PER_SECOND } from "@/core";
import { clampDelta } from "../logic/moves";
import { refId } from "../logic/picking";
import { snapMove } from "../logic/snap";
import { DRAG_PX, startDrag } from "@/ui";
import type { KeyDragOptions } from "../keyframe.types";

/** A copy of a diamond over it that is no key to anything that looks for one, nor takes the pointer. */
function cloneDiamond(diamond: HTMLElement): HTMLElement {
  const clone = diamond.cloneNode(true) as HTMLElement;
  delete clone.dataset.keyRef;
  clone.style.pointerEvents = "none";
  diamond.after(clone);
  return clone;
}

/**
 * Drags the selected keys: on move, the diamonds (found once, at the start) slide by the clamped
 * delta straight in the DOM; on release one `onDrop` with the delta. The delta snaps to the
 * playhead, clip ends and other keys (Ctrl turns that off) and to whole frames. With `copies` the
 * diamonds stay and copies of them, made as the drag begins, slide instead. A press that moves less
 * than the threshold is a click: `onClick`. Escape cancels.
 */
export function startKeyDrag({
  event,
  root,
  pxPerSecond,
  keys,
  copies,
  snap,
  onDrop,
  onClick,
}: KeyDragOptions): void {
  const wanted = new Set(keys.map(({ ref }) => refId(ref)));
  const diamonds = [...root.querySelectorAll<HTMLElement>("[data-key-ref]")].filter((el) =>
    wanted.has(el.dataset.keyRef ?? ""),
  );
  const moved = keys.map((k) => k.moved);
  let delta = 0;
  let dragging = false;
  let clones: HTMLElement[] = [];

  const show = (px: number) => {
    const sliding = copies ? clones : diamonds;
    for (const el of sliding) el.style.translate = px === 0 ? "" : `${px}px`;
  };
  const putBack = () => {
    show(0);
    for (const clone of clones) clone.remove();
  };
  startDrag({
    event,
    threshold: 0,
    onMove(dx, _dy, e) {
      // Only time moves a key, so only horizontal travel turns a click into a drag.
      if (!dragging && Math.abs(dx) < DRAG_PX) return;
      // Not at the press: by now the diamonds are drawn as selected.
      if (!dragging && copies) clones = diamonds.map(cloneDiamond);
      dragging = true;
      const wantedDelta = Math.round((dx / pxPerSecond) * MICROS_PER_SECOND);
      const { targets, fps } = snap(e.ctrlKey || e.metaKey);
      const times = moved.map((m) => m.time);
      const snapped = snapMove(
        clampDelta(moved, wantedDelta),
        times,
        targets,
        pxPerSecond,
        fps,
        copies,
      );
      delta = clampDelta(moved, snapped);
      show((delta / MICROS_PER_SECOND) * pxPerSecond);
    },
    onEnd() {
      putBack();
      if (!dragging) onClick?.();
      else if (delta !== 0) onDrop(delta);
    },
    onCancel: putBack,
  });
}
