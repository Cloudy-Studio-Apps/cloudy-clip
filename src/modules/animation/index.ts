/**
 * Animation module: who holds keys (clips, and what other modules contribute), what can be keyed,
 * and how keys are written.
 * @module animation
 */
/** Points: what of a clip can be keyed (`keyTargets`) and what can hold keys (`keyOwners`). */
export { keyOwners, keyTargets } from "./animation.points";
/** Declare a target and a kind of owner. */
export { defineKeyOwner, defineKeyTarget } from "./logic/define";
/** Makes a complete field by kind of value: `number`, `color`, `paint`, `step` and `mix`. */
export { keyField } from "./logic/field";
/**
 * For commands, each failing with its `animation.*` code: an owner, a field and a key that must
 * exist, a value as its field stores it (`checkKeyValue`), and the failure for one it can't take.
 */
export {
  checkKeyValue,
  invalidValue,
  requireField,
  requireKey,
  requireOwner,
} from "./animation.guards";
/**
 * Building the track to write: a timeline time brought into the owner (`clampToOwner`), a field's
 * track still without keys (`emptyTrack`), and its track with a key at a time (`keyAt`). `trackAt`
 * finds the track an owner has at a path, whatever text that path is, and `reachAt` says where
 * two of its keys merge.
 */
export { clampToOwner, emptyTrack, keyAt, reachAt, trackAt } from "./logic/track";
/** Changes the tracks some keys are on, all in one step: what a command over chosen keys runs. */
export { editKeys } from "./animation.edit";
/**
 * Smooth keys, for a view that shows an edit before it is saved: `settleSmooth` is what `write` does to
 * them, `alignKeys` what turning Smooth on does.
 */
export { alignKeys, settleSmooth } from "./logic/settle";
/**
 * The two sides of a key (`SIDES`): one side's handle, reach and speed (`sideHandle`), whether that
 * handle is off (`isOff`), whether the two are in line (`inLine`), and what reads and places them.
 */
export {
  changeOf,
  fromSide,
  graphNumber,
  inLine,
  isOff,
  otherSide,
  paceAt,
  readingChange,
  sideHandle,
  SIDES,
  signOf,
} from "./logic/slopes";
/** A segment's curve with a handle put elsewhere (`withSide`), taken off, brought out or turned to a speed. */
export {
  forwardBezier,
  handleAtSpeed,
  handledEase,
  turned,
  withOwnSide,
  withoutSide,
  withSide,
} from "./logic/shaping";
/** The numbers the sides of a key are measured with. */
export { animationConfig } from "./animation.config";
export type { KeySide, SettleOptions, SideHandle } from "./animation.sides.types";
export type {
  AnimationApi,
  ColorKeyField,
  KeyEdit,
  KeyField,
  KeyOwner,
  KeyOwnerKind,
  KeyPlace,
  KeyRef,
  KeyTarget,
  MixKeyField,
  NumberFieldOptions,
  NumberKeyField,
  PaintKeyField,
  PickedKeys,
  StepKeyField,
} from "./animation.types";

/** Module definition, loaded by the app shell. */
export { animationModule } from "./animation.module";
/** Handle for `require(animationRef)` / `useModule(animationRef)`. */
export { animationRef } from "./animation.ref";
