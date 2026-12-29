import { useCallback, useState } from "react";
import { useModule } from "@/core";
import { Popover } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import type { ScreenPoint } from "../keyframe.types";
import { editorState } from "../logic/edit";
import { KeyEditorForm } from "./KeyEditorForm";
import { useCurrentOwnerOf } from "./owner.hook";

/** The popover that edits the time, value and curve of the selected keys, as they are when it opens. */
export function KeyEditor({ at }: { at: ScreenPoint }) {
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();
  const [state] = useState(() => editorState(ownerOf, view.getState().selection));
  const close = useCallback(() => view.setState({ editing: null }), [view]);
  if (!state) return null;
  return (
    <Popover at={at} open onOpenChange={close}>
      <KeyEditorForm state={state} onClose={close} />
    </Popover>
  );
}
