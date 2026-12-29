import { useEffect, useRef, useState } from "react";
import { formatTimecode, useKernel } from "@/core";
import { inPopup } from "@/ui";
import { changeKeys } from "../keyframe.change.command";
import type { EditorForm, EditorState } from "../keyframe.editor.types";
import { editorChange, editorState } from "../logic/edit";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * What the key popover holds until it is saved. `save` writes it with one command, worked out on the
 * keys as they are by then, and closes; with text that can't be read, or when the command fails, it
 * stays open as it was. Until something is typed or picked, a wheel outside closes it.
 */
export function useEditorForm(opened: EditorState, onClose: () => void) {
  const { bus } = useKernel();
  const ownerOf = useCurrentOwnerOf();
  const [form, setForm] = useState<EditorForm>(() => ({
    time: formatTimecode(opened.time),
    value: opened.value,
    ease: opened.ease,
    unread: {},
  }));
  /** The form as it is now: Enter saves right after the box it was pressed in has given its text. */
  const latest = useRef(form);
  /** Something was typed or picked, in the form already or not. */
  const touched = useRef(false);
  const saving = useRef(false);

  // The wheel is what scrolls or zooms the panel with this open: it would float away from its key.
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (!touched.current && !inPopup(event.target)) onClose();
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: true });
    return () => window.removeEventListener("wheel", onWheel, true);
  }, [onClose]);

  const touch = () => {
    touched.current = true;
  };
  const put = (patch: Partial<EditorForm>) => {
    touch();
    latest.current = { ...latest.current, ...patch };
    setForm(latest.current);
  };
  const setUnread = (box: string, text: string | undefined) => {
    const unread = { ...latest.current.unread };
    if (text === undefined) delete unread[box];
    else unread[box] = text;
    put({ unread });
  };
  /** `from` is what it was asked from. */
  const save = async (from: HTMLElement) => {
    // A box lets go of the focus as it gives its text: back, for when this stays open.
    from.focus();
    if (saving.current || Object.keys(latest.current.unread).length > 0) return;
    const now = editorState(ownerOf, opened.keys);
    const change = now && editorChange(ownerOf, opened, now, latest.current);
    if (change) {
      saving.current = true;
      const { ok } = await bus.run(changeKeys, change);
      saving.current = false;
      if (!ok) return;
    }
    onClose();
  };
  return { form, put, setUnread, touch, save };
}
