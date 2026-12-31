import { useEffect } from "react";
import { useStore } from "zustand";
import { EDITOR_PAGE, pagesRef, useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { isInSpace, projectRef } from "@/modules/project";
import { transformRef } from "../transform.ref";
import type { TakeCanvasOptions } from "../transform.types";

/**
 * Takes the canvas for a tool while it is `active` and mounted (`TransformApi.takeCanvas`). While the
 * clip `flatFor` is in space the preview also draws flat, `active` or not: for a tool that shows or edits that
 * clip's own picture. Not on another page: the editor stays mounted there, hidden, and those draw it in space.
 */
export function useTakeCanvas(
  owner: string,
  active = true,
  { flatFor }: TakeCanvasOptions = {},
): void {
  const { takeCanvas } = useModule(transformRef);
  const { setFlat } = useModule(previewRef).picture;
  const onEditor = useStore(useModule(pagesRef).store, (s) => s.active === EDITOR_PAGE);
  const isInside = useStore(useModule(projectRef).store.api, ({ clips }) => {
    const clip = flatFor === undefined ? undefined : clips[flatFor];
    return clip !== undefined && isInSpace(clip);
  });
  useEffect(() => {
    if (!active) return;
    takeCanvas(owner, true);
    return () => takeCanvas(owner, false);
  }, [active, owner, takeCanvas]);
  useEffect(() => {
    if (!onEditor || !isInside) return;
    setFlat(owner, true);
    return () => setFlat(owner, false);
  }, [onEditor, isInside, owner, setFlat]);
}
