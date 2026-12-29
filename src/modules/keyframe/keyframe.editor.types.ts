// Types of the popover that edits keys: what it opened on, what it holds, what it saves.
import type { Micros } from "@/core";
import type { KeyField, KeyOwner, KeyRef } from "@/modules/animation";
import type { KeyEase, KeyValue } from "@/modules/project";

/** The keys the popover edits, as they were when it opened. */
export interface EditorState {
  keys: KeyRef[];
  /** The earliest key's owner: its name shows, and a typed time lands on its frames. */
  owner: KeyOwner;
  /** The earliest key's timeline time. */
  time: Micros;
  /** Undefined when the keys' values differ. */
  value: KeyValue | undefined;
  /** Undefined with keys of several paths or kinds: they have no value in common to edit. */
  field: KeyField | undefined;
  /** The curve of the segments the strip would change, linear when they have none; undefined when they differ. */
  ease: KeyEase | undefined;
  /** The keys a new curve goes to (`selectedCurves`). */
  curveKeys: KeyRef[];
}

/** What the popover holds. `value` and `ease` are undefined while the keys differ. */
export interface EditorForm {
  /** As typed. */
  time: string;
  value: KeyValue | undefined;
  ease: KeyEase | undefined;
  /** The text that can't be read, by its box (`time`, `value`, a curve's number). Nothing is saved with any. */
  unread: Readonly<Record<string, string>>;
}

/** What `keyframe.change` takes. */
export interface KeyChange {
  keys: KeyRef[];
  delta?: Micros;
  value?: KeyValue;
  ease?: KeyEase;
  easeKeys?: KeyRef[];
}
