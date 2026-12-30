import type { z } from "zod";
import type { CommandContext, Micros } from "@/core";
import type {
  Clip,
  CompositionId,
  EasePresetId,
  Keyframe,
  KeyTrack,
  KeyValue,
  ProjectState,
  Track,
} from "@/modules/project";
import type { SettleOptions } from "./animation.sides.types";

/** Names one key: whose it is, on which value, and which one. */
export interface KeyRef {
  /** A clip's id, or the id of anything a kind in `keyOwners` finds. */
  ownerId: string;
  path: string;
  keyId: string;
}

/** Whose value was refused and on which key, for the details of `animation.invalid_value`. */
export type KeyPlace = Partial<Pick<KeyRef, "ownerId" | "keyId">>;

/** What every field that can be keyed says, whatever its values are. */
interface KeyFieldBase {
  /** Where the value sits: `"transform.x"`. */
  path: string;
  /** Full name, clear on its own: "Position X", "Outline color". */
  label: string;
  /** The section it belongs to, for menus: "Transform", "Outline". */
  section: string;
  /** The value sits under its own key on the clip (`transform.x`), not in `props`. */
  shared?: true;
  /** Can be keyed, but left out of the panel's Add menu: too many to pick from (a mask point's). */
  quiet?: true;
  /**
   * The preview can draw a value of it before it is saved (`previewProps`). Only for one that sits
   * alone at its path: where a module takes its whole group at once, a patch would replace the rest.
   */
  live?: true;
  /** False where a track can't loop (speed). */
  loops?: false;
  /** The preset its first key gets. Missing means `projectConfig.ease.first`. */
  firstEase?: EasePresetId;
  /** A set of fields listed as one until asked for: those of a mask, of a grade's correction. */
  group?: { prefix: string; label: string };
  /** The value now, with `clip` already at the time wanted. Not called for owners that aren't clips. */
  read(clip: Clip): KeyValue;
  /** Makes `value` the static value, for when the last key goes. */
  commitStatic(ctx: CommandContext, ownerId: string, value: KeyValue): Promise<unknown>;
}

/** What only some kinds of field have. */
interface KeyFieldParts {
  /** The least and greatest value of a number. */
  min?: number;
  max?: number;
  /** A number that wraps instead of stopping at its range (360 for rotation). */
  wrap?: number;
  /**
   * How a number shows: stored × `scale`, with `unit`. `sides` names it by its sign instead of a
   * unit (below zero, zero, above): a pan's L, C, R. `step` is in stored units, while `scale`
   * applies to the shown value.
   */
  display?: {
    scale?: number;
    unit?: string;
    step?: number;
    sides?: readonly [string, string, string];
  };
  /** The allowed values of an enum; a `step` field without them is true or false. */
  values?: readonly string[];
  /** How each of `values` shows. */
  labels?: Readonly<Record<string, string>>;
  /** Progress between two keys stays in 0 to 1, for values an overshoot would break. */
  bounded?: true;
  /** Checks a value of a `mix`; what it gives back is what a key stores. */
  schema?: z.ZodType<KeyValue>;
}

/** A field of one blend, with the parts it may have; the compiler refuses the others. */
type KeyFieldOf<B extends KeyTrack["blend"], K extends keyof KeyFieldParts = never> = KeyFieldBase &
  Pick<KeyFieldParts, K> & { [P in Exclude<keyof KeyFieldParts, K>]?: never } & { blend: B };

/** A number that can be keyed. */
export type NumberKeyField = KeyFieldOf<"number", "min" | "max" | "wrap" | "display">;
/** A `#rrggbb` color that can be keyed. */
export type ColorKeyField = KeyFieldOf<"color">;
/** A color or a gradient that can be keyed. */
export type PaintKeyField = KeyFieldOf<"paint">;
/** An enum or a boolean that can be keyed: it jumps from key to key. */
export type StepKeyField = KeyFieldOf<"step", "values" | "labels">;
/** Plain data (lists, objects) that can be keyed, blended member by member. */
export type MixKeyField = KeyFieldOf<"mix", "bounded" | "schema"> &
  Required<Pick<KeyFieldParts, "schema">>;

/** A value that can hold keys. Make one with `keyField`. */
export type KeyField = NumberKeyField | ColorKeyField | PaintKeyField | StepKeyField | MixKeyField;

/** What `keyField.number` takes. */
export type NumberFieldOptions = Omit<NumberKeyField, "blend" | "min" | "max"> & {
  range?: { min?: number; max?: number };
};

/** Something whose values of a clip can be keyed: the element's fields, or a module's own. */
export interface KeyTarget {
  id: string;
  /**
   * The fields of a clip, which sits on `track`. Should depend on those two only: it is asked once
   * per state of the clip, and not always while that state is the store's.
   */
  fields(clip: Clip, track: Track): readonly KeyField[];
  /** Runs once in the same command, after tracks of this target changed; `before` is the clip as it was. */
  afterWrite?(ctx: CommandContext, ownerId: string, before: Clip): void | Promise<void>;
}

/** A kind of thing that can hold keys: `clip`, and what other modules contribute. */
export interface KeyOwnerKind {
  /** `"clip"`, `"sound.track"`, an addon's. */
  kind: string;
  /** What its owners' ids are, in words, for agents: "a clip id". */
  ids: string;
  /** The owner with this id, with or without keys, or undefined when it isn't one of this kind. */
  find(state: ProjectState, id: string): KeyOwner | undefined;
  /** Every owner of a composition with at least one key. */
  animated(state: ProjectState, compositionId: CompositionId): readonly KeyOwner[];
}

/** Something that holds keys, as it is in one project state. */
export interface KeyOwner {
  id: string;
  kind: string;
  /** The name the panel shows. A clip has none here: its element names it. */
  label?: string;
  /** Whether its keys are sound: such owners also show on the Sound page. */
  sound: boolean;
  /** Its key tracks by path. */
  animation: Readonly<Record<string, KeyTrack>>;
  /** Timeline times its keys may take: `end` is the last one. */
  start: Micros;
  end: Micros;
  /** One frame of its composition: half of it is how close two keys merge. */
  frame: Micros;
  /** Frame rate of its composition: what keys land on. */
  fps: number;
  /** From timeline time to the time its keys are on. */
  toKeyTime(time: Micros): Micros;
  /** From the time its keys are on to timeline time. */
  toTimeline(t: Micros): Micros;
  /** Its keyable fields, one per path. */
  fields: readonly KeyField[];
  /** A field's value at a timeline time. */
  read(field: KeyField, time: Micros): KeyValue;
  /** Stores its tracks in a draft; none means no keys. */
  write(draft: ProjectState, animation: Record<string, KeyTrack> | undefined): void;
  /** Runs in the same command after tracks at `paths` changed. */
  afterWrite?(ctx: CommandContext, paths: readonly string[]): Promise<void>;
}

/** The new state of some tracks of one owner. */
export interface KeyEdit {
  ownerId: string;
  /** By path; undefined, or a track without keys, removes the track. */
  tracks: Record<string, KeyTrack | undefined>;
  /**
   * Where a track went: the value its field keeps, a number brought into its range. Not used where a
   * track is left, nor where the track that went has no field any more.
   */
  statics?: Record<string, KeyValue>;
}

/** The animation module's API. States are the project store's own, never a draft. */
export interface AnimationApi {
  /** The owner with this id, or undefined. The same object for the same state. */
  owner(state: ProjectState, id: string): KeyOwner | undefined;
  /** What an `ownerId` can be, in words: the `ids` of every kind. */
  ownerIds(): string;
  /** Every owner with keys in a composition: its clips, track by track, then the other kinds. */
  animated(state: ProjectState, compositionId: CompositionId): readonly KeyOwner[];
  /** One field of an owner, or undefined when it can't be keyed. */
  field(owner: KeyOwner, path: string): KeyField | undefined;
  /**
   * The one way to write keys: checks every edit, stores the tracks in one step, makes values static
   * where a track went, then runs `afterWrite` once per owner. Edits of one owner apply in order.
   * Smooth keys an edit takes out of line are settled (`settleSmooth`), as `settle` says; false stores
   * the tracks as given.
   * Fails with `animation.owner_not_found`, `animation.not_keyable` or `animation.invalid_value`,
   * changing nothing.
   */
  write(
    ctx: CommandContext,
    edits: readonly KeyEdit[],
    settle?: SettleOptions | false,
  ): Promise<void>;
}

/** One track `editKeys` changes, and its keys that were named, in the order given. */
export interface PickedKeys {
  owner: KeyOwner;
  path: string;
  /** Undefined when nothing declares the path any more: its keys can still go, move and ease. */
  field: KeyField | undefined;
  track: KeyTrack;
  picked: readonly Keyframe[];
}

/** What `write` does to one owner, worked out before anything is stored. */
export interface OwnerPlan {
  owner: KeyOwner;
  /** Its tracks after every edit. */
  animation: Record<string, KeyTrack>;
  /** The value each field without a track keeps, by path. */
  statics: Map<string, { field: KeyField; value: KeyValue }>;
}
