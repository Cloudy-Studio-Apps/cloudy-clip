import { useEffect, type RefObject } from "react";
import { useKernel, useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { timelineConfig, timelineRef, useTimelineScope } from "@/modules/timeline";
import { DRAG_PX, inPopup } from "@/ui";
import { moveKeys } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import type { PanelActions } from "../keyframe.actions.types";
import type { KeyBox, PanelOwner } from "../keyframe.types";
import { keepListed, openKeyEditor } from "../keyframe.view.store";
import { landsOnItself, movedKey } from "../logic/moves";
import { findKeys, keysAtTime, keysInBox, parseRef, refId, toggled } from "../logic/picking";
import { startBoxSelect } from "./box.gesture";
import { startKeyDrag } from "./key.gesture";
import { useCurrentOwnerOf } from "./owner.hook";
import { useKeySnap } from "./snap.hook";

/**
 * The panel's pointer: presses select keys and start drags (with Alt, of copies) and rubber bands, a
 * press inside sets `focused`, which gives the panel the keyboard (`usePanelShortcuts`), and one
 * outside clears it (not one that only scrubs). A double-click on a diamond opens the popover that
 * edits its keys.
 */
export function usePanelKeys(root: RefObject<HTMLElement | null>, actions: PanelActions): void {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();
  const timeline = useModule(timelineRef);
  const scope = useTimelineScope();
  const snapFor = useKeySnap();

  useEffect(() => {
    const panel = root.current;
    if (!panel) return;

    const drag = (event: PointerEvent, refs: readonly KeyRef[], onClick?: () => void) => {
      const found = findKeys(ownerOf, refs);
      const copies = event.altKey;
      startKeyDrag({
        event,
        root: panel,
        pxPerSecond: timeline.view.getState().pxPerSecond,
        keys: found.map((key) => ({ ref: key.ref, moved: movedKey(key) })),
        copies,
        snap: snapFor(refs, copies),
        onDrop: (delta) => {
          if (!copies) void bus.run(moveKeys, { keys: refs.slice(), delta });
          // So short a drag that a copy would still be on its own key is none.
          else if (!found.some((key) => landsOnItself(key, delta))) actions.duplicate(delta);
        },
        onClick,
      });
    };

    const select = (event: PointerEvent, refs: readonly KeyRef[]) => {
      const additive = event.ctrlKey || event.metaKey || event.shiftKey;
      const current = view.getState().selection;
      if (additive) {
        view.setState({ selection: toggled(current, refs) });
        return;
      }
      const held = refs.every((r) => current.some((s) => refId(s) === refId(r)));
      const next = held ? current : refs.slice();
      if (!held) view.setState({ selection: next });
      const narrows = held && current.length > refs.length;
      drag(event, next, narrows ? () => view.setState({ selection: refs.slice() }) : undefined);
    };

    /** The keys a diamond stands for: its own, or on a summary one every key of its owner at that time. */
    const keysOf = (diamond: HTMLElement): readonly KeyRef[] => {
      const { keyRef, keySummary = "" } = diamond.dataset;
      if (keyRef !== undefined) {
        const ref = parseRef(keyRef);
        return ref ? [ref] : [];
      }
      const [ownerId, time] = keySummary.split("|");
      const owner = ownerId ? ownerOf(ownerId) : undefined;
      return owner && time ? keysAtTime(owner, Number(time)) : [];
    };
    const diamondAt = (target: Element) =>
      target.closest<HTMLElement>("[data-key-ref], [data-key-summary]");

    /** Where the last press began. */
    let pressX = 0;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      view.setState({ focused: true });
      if (e.button !== 0) return;
      pressX = e.clientX;
      const diamond = diamondAt(e.target);
      if (diamond) {
        const refs = keysOf(diamond);
        if (refs.length > 0) select(e, refs);
      } else if (e.target.closest("[data-key-plane]")) {
        const additive = e.ctrlKey || e.metaKey || e.shiftKey;
        // A header lies over rows: a press there clears as on any empty place, but draws no band.
        if (e.target.closest("[data-key-header]")) {
          if (!additive) view.setState({ selection: [] });
          return;
        }
        startBoxSelect({
          event: e,
          root: panel,
          onDone: (box) => {
            // An owner's rows scroll up under its header: a key above its lower edge is out of sight.
            const headers = new Map(
              [...panel.querySelectorAll<HTMLElement>("[data-key-header]")].map((el) => [
                el.dataset.keyHeader,
                el.getBoundingClientRect().bottom,
              ]),
            );
            const boxes: KeyBox[] = [
              ...panel.querySelectorAll<HTMLElement>("[data-key-ref]"),
            ].flatMap((el) => {
              const ref = parseRef(el.dataset.keyRef ?? "");
              const r = el.getBoundingClientRect();
              return ref && (r.top + r.bottom) / 2 >= (headers.get(ref.ownerId) ?? -Infinity)
                ? [{ ref, box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }]
                : [];
            });
            const hit = keysInBox(boxes, box);
            const current = view.getState().selection;
            view.setState({
              selection: additive
                ? [...current, ...hit.filter((h) => !current.some((s) => refId(s) === refId(h)))]
                : hit,
            });
          },
        });
      }
    };

    // After both presses, which only select: the second one ends before this comes.
    const onDouble = (e: MouseEvent) => {
      const diamond = e.target instanceof Element ? diamondAt(e.target) : null;
      const toggles = e.ctrlKey || e.metaKey || e.shiftKey;
      const dragged = Math.abs(e.clientX - pressX) >= DRAG_PX;
      if (!diamond || toggles || dragged) return;
      view.setState({ selection: keysOf(diamond).slice() });
      openKeyEditor(view, { x: e.clientX, y: e.clientY });
    };

    // A press anywhere else (a track, the preview) hands the shortcuts back to the clips, but not
    // one in the keys' own menu, nor on the ruler. Ctrl+V doesn't mind: a press chooses the clip or the
    // time to paste the keys at.
    const onAnyDown = (e: PointerEvent) => {
      // The editor's panel stays mounted under a page with its own, where every press is outside it.
      if (timeline.activeScope() !== scope) return;
      if (!(e.target instanceof Element) || panel.contains(e.target) || inPopup(e.target)) return;
      if (!e.target.closest(timelineConfig.selectors.scrub)) view.setState({ focused: false });
    };

    panel.addEventListener("pointerdown", onDown);
    panel.addEventListener("dblclick", onDouble);
    window.addEventListener("pointerdown", onAnyDown, true);
    return () => {
      panel.removeEventListener("pointerdown", onDown);
      panel.removeEventListener("dblclick", onDouble);
      window.removeEventListener("pointerdown", onAnyDown, true);
    };
  }, [root, bus, view, ownerOf, timeline, scope, actions, snapFor]);
}

/**
 * Keeps the key selection to the owners the panel lists each time that list changes, and lets go of
 * the keys and the shortcuts when the panel goes. While the list stays, so does a point selected on
 * a volume line's lane, listed or not: Delete after dragging it must not reach the clips.
 */
export function usePanelSelection(rows: readonly PanelOwner[]): void {
  const { view } = useModule(keyframeRef);
  const listed = rows.map((row) => row.owner.id).join("|");
  useEffect(() => keepListed(view, new Set(listed.split("|"))), [listed, view]);
  useEffect(() => () => view.setState({ focused: false, selection: [] }), [view]);
}
