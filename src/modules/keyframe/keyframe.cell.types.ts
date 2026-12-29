// Types of the cells that show and edit a field's value.
import type { Ref } from "react";
import type { KeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";

/** What a cell of a value takes. It knows neither the playhead nor commands: its owner does. */
export interface ValueCellProps<F extends KeyField = KeyField> {
  field: F;
  /** Undefined when the values it is for differ: the cell is empty, and can still be edited. */
  value: KeyValue | undefined;
  /** An edit begins: a drag, or a box, picker or menu that opens. */
  onStart?(): void;
  /** Each step of a drag, before it is saved. */
  onLive?(value: KeyValue): void;
  /** A finished edit that changed the value. */
  onCommit(value: KeyValue): void;
  /** A drag was dropped: what `onLive` drew goes. */
  onCancel?(): void;
  disabled?: boolean;
  /** To show other values with no render, as the playhead moves. */
  ref?: Ref<ValueCellHandle>;
}

/** Writes a value into a cell, straight in the DOM. */
export interface ValueCellHandle {
  show(value: KeyValue | undefined): void;
}

/** What a cell shows, for its own drags. */
export interface CellShown {
  /** The last value its owner gave. */
  read(): KeyValue | undefined;
  /** Paints a dragged value, over what its owner gives, until `release`. */
  hold(value: KeyValue): void;
  release(): void;
}

/** Edits one field's value at the playhead. */
export interface ValueEdit {
  /** Pauses playback, so the value lands on the frame shown. */
  start(): void;
  live(value: KeyValue): void;
  commit(value: KeyValue): void;
  cancel(): void;
}
