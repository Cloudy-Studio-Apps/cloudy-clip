import { useEffect, type RefObject } from "react";
import { LOCAL_ACTOR, matchKeybinding, useKernel, useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { timelineRef, useOwnShortcut, useTimelineScope, timelineConfig } from "@/modules/timeline";
import { DRAG_PX, inPopup } from "@/ui";
import { KEY_ACTIONS } from "../keyframe.actions";
import { moveKeys } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import type { KeyActionSpec, PanelActions } from "../keyframe.actions.types";
import type { KeyBox, PanelOwner } from "../keyframe.types";
import { keepListed, openKeyEditor } from "../keyframe.view.store";
import { findKey, keysAtTime, keysInBox, parseRef, refId, toggled } from "../logic/picking";
import { ownerEnd } from "../logic/range";
import { startBoxSelect } from "./box.gesture";
import { startKeyDrag } from "./key.gesture";
import { useCurrentOwnerOf } from "./owner.hook";
import { useKeySnap } from "./snap.hook";

/**
 * The panel's pointer and keyboard: presses select keys and start drags and rubber bands, a press
 * inside sets `focused` and one outside clears it (not one that only scrubs), and, while focused
 * with keys selected, Delete, Ctrl+C and Ctrl+V act on the keys before the app's shortcuts see them.
 * A double-click on a diamond opens the popover that edits its keys.
 */
export function usePanelKeys(root: RefObject<HTMLElement | null>, actions: PanelActions): void {
  const { bus } = useKernel();
  const { view, clipboard } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();
  const timeline = useModule(timelineRef);
  const scope = useTimelineScope();
  const isOwn = useOwnShortcut();
  const snapFor = useKeySnap();

  useEffect(() => {
    const panel = root.current;
    if (!panel) return;

    const drag = (event: PointerEvent, refs: readonly KeyRef[], onClick?: () => void) => {
      const keys = refs.flatMap((ref) => {
        const found = findKey(ownerOf, ref);
        if (!found) return [];
        const { owner, key } = found;
        const moved = { time: owner.toTimeline(key.t), start: owner.start, end: ownerEnd(owner) };
        return [{ ref, moved }];
      });
      startKeyDrag({
        event,
        root: panel,
        pxPerSecond: timeline.view.getState().pxPerSecond,
        keys,
        snap: snapFor(refs),
        onDrop: (delta) => void bus.run(moveKeys, { keys: refs.slice(), delta }),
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
        startBoxSelect({
          event: e,
          root: panel,
          onDone: (box) => {
            const boxes: KeyBox[] = [
              ...panel.querySelectorAll<HTMLElement>("[data-key-ref]"),
            ].flatMap((el) => {
              const ref = parseRef(el.dataset.keyRef ?? "");
              const r = el.getBoundingClientRect();
              return ref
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

    // The last thing copied is what Ctrl+V pastes; only the editor's timeline pastes clips.
    const pastesKeys = () => {
      const keys = clipboard.get(LOCAL_ACTOR)?.copiedAt;
      if (keys === undefined) return false;
      return scope !== "all" || keys > (timeline.clipboard.get(LOCAL_ACTOR)?.copiedAt ?? 0);
    };

    const entries: readonly KeyActionSpec[] = Object.values(KEY_ACTIONS);
    // The easing keys are the app's: they work with the last press outside the panel too.
    const shortcuts = entries.flatMap((action) =>
      action.eases ? [] : (action.shortcuts ?? []).map((keys) => ({ ...keys, action })),
    );
    // Delete with a modifier held is still Delete: the canvas's takes it so, and would lose a mask.
    const actionOf = (e: KeyboardEvent): KeyActionSpec | undefined => {
      const bare = { key: e.key, ctrlKey: false, metaKey: false, shiftKey: false };
      return matchKeybinding(KEY_ACTIONS.remove.shortcuts, bare)
        ? KEY_ACTIONS.remove
        : matchKeybinding(shortcuts, e)?.action;
    };

    const onKey = (e: KeyboardEvent) => {
      // While the popover is open the keys pressed are for it.
      if (view.getState().editing) return;
      // The editor's panel stays mounted under a page with its own: only the one in view answers.
      const action = isOwn(e) ? actionOf(e) : undefined;
      const { focused, selection } = view.getState();
      const answers = action === KEY_ACTIONS.paste ? pastesKeys() : focused && selection.length > 0;
      if (!action || !answers) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      action.run(actions);
    };

    panel.addEventListener("pointerdown", onDown);
    panel.addEventListener("dblclick", onDouble);
    window.addEventListener("pointerdown", onAnyDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      panel.removeEventListener("pointerdown", onDown);
      panel.removeEventListener("dblclick", onDouble);
      window.removeEventListener("pointerdown", onAnyDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [root, bus, view, clipboard, ownerOf, timeline, scope, isOwn, actions, snapFor]);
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
