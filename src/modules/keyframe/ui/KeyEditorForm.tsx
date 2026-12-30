import type { KeyboardEvent, ReactNode } from "react";
import { parseTimecode, useModule } from "@/core";
import { Button, SelectField } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { EditorForm, EditorState } from "../keyframe.editor.types";
import { formatValue } from "../logic/format";
import { typedNumber } from "../logic/value";
import { EaseFields } from "./EaseFields";
import { useCurves } from "./curves.hook";
import { EditorBox } from "./EditorBox";
import { useEditorForm } from "./editor.form.hook";
import { useOwnerDisplay } from "./owner.hook";
import { ValueCell } from "./ValueCell";

/** The unread text without that of a curve's numbers, which goes when another curve is picked. */
const keptText = (unread: EditorForm["unread"]): EditorForm["unread"] =>
  Object.fromEntries(Object.entries(unread).filter(([box]) => box === "time" || box === "value"));

/** One line of the form: its name, and what edits it. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-2 text-sm text-muted-foreground">
      <span aria-hidden>{label}</span>
      <div className="flex min-w-0 items-center gap-2">{children}</div>
    </div>
  );
}

interface KeyEditorFormProps {
  /** The keys as they were when the popover opened. */
  opened: EditorState;
  onClose(): void;
}

/**
 * Time, Value and Curve of the keys. Nothing reaches the project until Enter or Save, which write what
 * changed in one step and close; with text that can't be read, or a save that fails, it stays open as
 * it was. Escape closes and saves nothing.
 */
export function KeyEditorForm({ opened, onClose }: KeyEditorFormProps) {
  const { name } = useOwnerDisplay(opened.owner);
  const list = useCurves();
  const { nameOf, ease: easeOf } = useModule(keyframeRef).curves;
  const { form, put, setUnread, touch, save } = useEditorForm(opened, onClose);

  // Before the boxes, which take Escape for themselves.
  const onBoxKey = (event: KeyboardEvent) => {
    const box = event.target;
    // A picker opened from here is drawn elsewhere, but its keys come through here too.
    if (!(box instanceof HTMLInputElement) || !event.currentTarget.contains(box)) return;
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onClose();
  };
  const onKey = (event: KeyboardEvent) => {
    const from = event.target as HTMLElement;
    if (event.key !== "Enter" || !event.currentTarget.contains(from)) return;
    event.preventDefault();
    if (event.repeat) from.focus();
    else void save(from);
  };

  const { keys, field, curveKeys } = opened;
  const isNumber = field?.blend === "number";
  const { unread } = form;
  /** A number is typed in a box like the others; what else there is, in its cell. */
  const typeValue = (text: string) => {
    if (!isNumber) return false;
    const value = typedNumber(text, field);
    // Emptied, keys that differ keep their own values.
    const emptied = text.trim() === "" && opened.value === undefined;
    if (value === undefined && !emptied) return false;
    put({ value });
    return true;
  };

  const several = keys.length > 1;
  const title = several ? `${keys.length} keys` : [name, field?.label].filter(Boolean).join(" · ");
  const preset = form.ease ? (nameOf(form.ease)?.id ?? "custom") : "";
  const curves = [
    ...(preset === "" ? [{ value: "", label: "Mixed" }] : []),
    ...list.map(({ id, label }) => ({ value: id, label })),
    ...(preset === "custom" ? [{ value: "custom", label: "Custom" }] : []),
  ];

  return (
    <div
      role="group"
      aria-label={title}
      // No shortcut runs while this is open, wherever the focus is.
      data-own-keys=""
      // Takes the focus of a press between the boxes, so the keys pressed next still come here.
      tabIndex={-1}
      className="flex flex-col gap-1.5 px-1.5 py-1 outline-none"
      style={{ width: keyframeConfig.editor.width }}
      onKeyDownCapture={onBoxKey}
      onKeyDown={onKey}
      onInput={touch}
    >
      <h4 className="truncate font-hand text-sm font-bold">{title}</h4>
      <Row label="Time">
        <EditorBox
          label="Time"
          shown={form.time}
          unread={unread.time}
          autoFocus={!isNumber}
          onUnread={(text) => setUnread("time", text)}
          onType={(time) => {
            if (parseTimecode(time) === null) return false;
            put({ time });
            return true;
          }}
        />
      </Row>
      {field && (
        <Row label="Value">
          {form.value === undefined && <span className="text-subtle-foreground">mixed</span>}
          {isNumber ? (
            <EditorBox
              label="Value"
              shown={form.value === undefined ? "" : formatValue(form.value, field)}
              unread={unread.value}
              autoFocus
              onUnread={(text) => setUnread("value", text)}
              onType={typeValue}
            />
          ) : (
            <ValueCell field={field} value={form.value} onCommit={(value) => put({ value })} />
          )}
        </Row>
      )}
      {curveKeys.length > 0 ? (
        <>
          <Row label="Curve">
            <SelectField
              label="Curve"
              className="flex-1"
              value={preset}
              options={curves}
              onChange={(id) => {
                const ease = easeOf(id);
                if (ease) put({ ease, unread: keptText(unread) });
              }}
            />
          </Row>
          {form.ease && (
            <EaseFields
              ease={form.ease}
              unread={unread}
              onChange={(ease) => put({ ease })}
              onUnread={setUnread}
            />
          )}
        </>
      ) : (
        field &&
        field.blend !== "step" && (
          <Row label="Curve">
            <span className="text-subtle-foreground">no key after it</span>
          </Row>
        )
      )}
      <div className="flex items-end gap-2">
        <p className="flex-1 text-xs text-subtle-foreground">
          Enter saves, Escape leaves it as it was.
          {several && " Time moves them together, from the first."}
        </p>
        <Button size="sm" onClick={(event) => void save(event.currentTarget)}>
          Save
        </Button>
      </div>
    </div>
  );
}
