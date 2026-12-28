import { useEffect, useMemo } from "react";
import { useStore } from "zustand";
import { EDITOR_PAGE, pagesRef, useKernel, useModule } from "@/core";
import { pause } from "@/modules/preview";
import { projectRef, useOpenComposition, type ClipId, type PathId } from "@/modules/project";
import { attachPath } from "../path.follow.commands";
import { pathRef } from "../path.ref";

/**
 * Adding clips to a path (`ui.picking`): `toggle` picks a clip or takes it back (one that already
 * follows stays), `done` attaches the picked ones in one step, `cancel` leaves everything as it was.
 */
export function usePicking() {
  const { bus } = useKernel();
  const { ui } = useModule(pathRef);
  const project = useModule(projectRef).store.api;
  return useMemo(() => {
    const cancel = () => ui.setState({ picking: null });
    return {
      start(pathId: PathId) {
        void bus.run(pause, {});
        ui.setState({ picking: { pathId, clipIds: [] }, drawing: null });
      },
      toggle(clipId: ClipId) {
        const { picking } = ui.getState();
        const clip = project.getState().clips[clipId];
        if (!picking || !clip || clip.follow?.pathId === picking.pathId) return;
        const { clipIds } = picking;
        const next = clipIds.includes(clipId)
          ? clipIds.filter((id) => id !== clipId)
          : [...clipIds, clipId];
        ui.setState({ picking: { ...picking, clipIds: next } });
      },
      done() {
        const { picking } = ui.getState();
        cancel();
        if (!picking) return;
        const { clips } = project.getState();
        const clipIds = picking.clipIds.filter((id) => clips[id]);
        if (clipIds.length > 0) void bus.run(attachPath, { clipIds, pathId: picking.pathId });
      },
      cancel,
    };
  }, [bus, ui, project]);
}

/** Ends the picking, changing nothing, on Escape and when its path's composition or the editor is left. */
export function usePickingEnd(): void {
  const { ui } = useModule(pathRef);
  const { cancel } = usePicking();
  const pathId = useStore(ui, (s) => s.picking?.pathId);
  const page = useStore(useModule(pagesRef).store, (s) => s.active);
  const open = useOpenComposition()?.id;
  const home = useStore(
    useModule(projectRef).store.api,
    (s) => s.paths?.[pathId ?? ""]?.compositionId,
  );
  const left = page !== EDITOR_PAGE || home === undefined || home !== open;

  useEffect(() => {
    if (!pathId) return;
    if (left) return cancel();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      cancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [pathId, left, cancel]);
}
