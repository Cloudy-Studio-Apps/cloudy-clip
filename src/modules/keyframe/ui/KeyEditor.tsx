import { useCallback, useState } from "react";
import { useModule } from "@/core";
import { Popover } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import type { ScreenPoint } from "../keyframe.types";
import { editorState } from "../logic/edit";
import { KeyEditorForm } from "./KeyEditorForm";
import { useCurrentOwnerOf } from "./owner.hook";

/** The popover that edits the time, value and curve of the selected keys. */
export function KeyEditor({ at }: { at: ScreenPoint }) {
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();
  const [opened] = useState(() => editorState(ownerOf, view.getState().selection));
  const close = useCallback(() => {
    // Not one opened since, when a save ends after this one is gone.
    if (view.getState().editing === at) view.setState({ editing: null });
  }, [view, at]);
  if (!opened) return null;
  return (
    <Popover at={at} onOpenChange={close}>
      <KeyEditorForm opened={opened} onClose={close} />
    </Popover>
  );
}
