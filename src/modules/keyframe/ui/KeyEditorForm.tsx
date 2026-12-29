import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { formatTimecode, useKernel } from "@/core";
import { EASE_PRESETS, presetEase, presetOf } from "@/modules/project";
import { SelectField, TypedField } from "@/ui";
import { changeKeys } from "../keyframe.change.command";
import { keyframeConfig } from "../keyframe.config";
import type { EditorForm, EditorState } from "../keyframe.types";
import { editorChange, typedTime } from "../logic/edit";
import { typedNumber } from "../logic/value";
import { EaseFields } from "./EaseFields";
import { useOwnerDisplay } from "./owner.hook";
import { ValueCell } from "./ValueCell";

const PRESETS = EASE_PRESETS.map(({ id, label }) => ({ value: id as string, label }));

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
  state: EditorState;
  onClose(): void;
}

/**
 * Time, Value and Curve of the keys. Nothing reaches the project until Enter, which saves what changed
 * in one step and closes; with a time that can't be read it stays open. Escape closes and saves nothing.
 */
export function KeyEditorForm({ state, onClose }: KeyEditorFormProps) {
  const { bus } = useKernel();
  const { name } = useOwnerDisplay(state.owner);
  const [form, setForm] = useState<EditorForm>(() => ({
    time: formatTimecode(state.time),
    value: state.value,
    ease: state.ease,
  }));
  /** The form as it is now: Enter saves right after the box it was pressed in has given its text. */
  const latest = useRef(form);
  const timeRow = useRef<HTMLDivElement>(null);
  const valueRow = useRef<HTMLDivElement>(null);
  const put = (patch: Partial<EditorForm>) => {
    latest.current = { ...latest.current, ...patch };
    setForm(latest.current);
  };

  const { keys, field, curveKeys } = state;
  const isNumber = field?.blend === "number";
  // A number opens ready to be typed over: pressing its cell is what opens the box.
  useLayoutEffect(() => {
    if (isNumber) valueRow.current?.querySelector("button")?.click();
  }, [isNumber]);

  const save = () => {
    if (typedTime(state, latest.current.time) === null) {
      return timeRow.current?.querySelector("input")?.focus();
    }
    const change = editorChange(state, latest.current);
    onClose();
    if (change) void bus.run(changeKeys, change);
  };

  // Before the boxes, which take Escape for themselves and put back a number they can't read.
  const onBoxKey = (event: KeyboardEvent) => {
    const box = event.target;
    // A picker opened from here is drawn elsewhere, but its keys come through here too.
    if (!(box instanceof HTMLInputElement) || !event.currentTarget.contains(box)) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
    } else if (event.key === "Enter" && isNumber && valueRow.current?.contains(box)) {
      const unread = box.value.trim() !== "" && typedNumber(box.value, field) === undefined;
      if (unread) event.stopPropagation();
    }
  };
  const onKey = (event: KeyboardEvent) => {
    // No key pressed in here is a shortcut; Escape is the popover's.
    if (event.key !== "Escape") event.stopPropagation();
    if (event.key !== "Enter" || !event.currentTarget.contains(event.target as Node)) return;
    event.preventDefault();
    save();
  };

  const several = keys.length > 1;
  const title = several ? `${keys.length} keys` : [name, field?.label].filter(Boolean).join(" · ");
  const preset = form.ease ? presetOf(form.ease) : "";
  const curves = [
    ...(preset === "" ? [{ value: "", label: "Mixed" }] : []),
    ...PRESETS,
    ...(preset === "custom" ? [{ value: "custom", label: "Custom" }] : []),
  ];

  return (
    <div
      role="group"
      aria-label={title}
      // Takes the focus of a press between the boxes, so the keys pressed next still come here.
      tabIndex={-1}
      className="flex flex-col gap-1.5 px-1.5 py-1 outline-none"
      style={{ width: keyframeConfig.editor.width }}
      onKeyDownCapture={onBoxKey}
      onKeyDown={onKey}
    >
      <h4 className="truncate font-hand text-sm font-bold">{title}</h4>
      <Row label="Time">
        <div ref={timeRow} className="flex min-w-0 flex-1">
          <TypedField
            label="Time"
            value={form.time}
            autoFocus={!isNumber}
            invalid={typedTime(state, form.time) === null}
            onCommit={(time) => {
              put({ time });
              return true;
            }}
          />
        </div>
      </Row>
      {field && (
        <Row label="Value">
          {form.value === undefined && <span className="text-subtle-foreground">mixed</span>}
          <div ref={valueRow} className="min-w-0 flex-1">
            <ValueCell field={field} value={form.value} onCommit={(value) => put({ value })} />
          </div>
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
                const ease = presetEase(id);
                if (ease) put({ ease });
              }}
            />
          </Row>
          {form.ease && <EaseFields ease={form.ease} onChange={(ease) => put({ ease })} />}
        </>
      ) : (
        field &&
        field.blend !== "step" && (
          <Row label="Curve">
            <span className="text-subtle-foreground">no key after it</span>
          </Row>
        )
      )}
      <p className="text-xs text-subtle-foreground">
        Enter saves, Escape leaves it as it was.
        {several && " Time moves them together, from the first."}
      </p>
    </div>
  );
}
