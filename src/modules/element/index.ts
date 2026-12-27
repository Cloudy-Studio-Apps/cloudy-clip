/**
 * Element module: kinds of clip declared once (properties, layout, picture, timeline look,
 * creation) and the generic commands that change their values.
 * @module element
 */
/** Changes the values of clips of one kind (partial patch, groups one level deep). */
export { setProps } from "./element.commands";
/** Puts values of clips back to their defaults. */
export { resetProps } from "./element.commands";
/** Checks a patch of an element's values (schema, read-only) and that its shared groups apply. */
export { checkGroupsApply, parsePatch } from "./element.guards";
/** Points: kinds of clip, shared property groups, custom value types. */
export { elements, propTypes, sharedGroups } from "./element.points";
/** Declares an element, a shared group or a custom prop type. */
export { defineElement, definePropType, defineSharedGroup } from "./logic/define";
/** Builders of declared properties, and the control a property uses by default. */
export { defaultControl, prop } from "./logic/props";
/** Gradient values: their schema, a default, and how to draw and show them. */
export {
  DEFAULT_GRADIENT,
  gradientCss,
  gradientLine,
  gradientPaint,
  gradientSchema,
} from "./logic/gradient";
/** An element's panel with every path checked and every control and label picked. */
export { resolveLayout } from "./logic/layout";
/** Each field's full name and section, following the panel's layout. */
export { fieldNames } from "./logic/names";
/** A stored number as a control shows it (opacity 0.6 → 60), and back. */
export { fromDisplay, toDisplay } from "./logic/display";
/** Every field of a property tree by path (`outline`, `outline.width`), for `resolveLayout`. */
export { indexFields } from "./logic/fields";
/** Whether a command can sit in a panel (takes clipIds, at most one more field). */
export { checkPanelCommand } from "./logic/commands";
/** The fields of an element that can hold keys (numbers, colors, enums, booleans), and the test for one field. */
export { isKeyable, keyableFields } from "./logic/keyable";
/** The label of a field path ("letterSpacing" → "Letter spacing"), and of an enum's value. */
export { enumLabel, labelOf } from "./logic/labels";
/** Measures text over a 2D canvas context (the engine and canvas tools measure alike). */
export { canvasTextMeasure } from "./logic/measure";
/** The Zod schema of a patch of values. */
export { patchSchema } from "./logic/schema";
/** Merging, resolving and minimizing values; reading a dotted path. */
export { getPath, mergeProps, minimizeProps, resolveProps } from "./logic/values";
export type {
  AnyElement,
  CreateEntry,
  CustomProps,
  CustomValues,
  DefinedElement,
  DisplayEnv,
  DrawEnv,
  ElementApi,
  ElementDefinition,
  ElementDisplay,
  FaceRequest,
  KeyableField,
  LayoutIssue,
  LayoutItem,
  LayoutSource,
  LayoutControlOf,
  LayoutSection,
  NormalizeEnv,
  PanelCommandCheck,
  PropCondition,
  PictureDefinition,
  PropertyTree,
  PropsOf,
  PropsPatch,
  PropSpec,
  PropType,
  PropUi,
  ResolvedElement,
  ResolvedItem,
  ResolvedSection,
  SharedGroup,
  TextMeasure,
  TextMeasureContext,
} from "./element.types";

/** Module definition, loaded by the app shell. */
export { elementModule } from "./element.module";
/** Handle for `require(elementRef)` / `useModule(elementRef)`. */
export { elementRef } from "./element.ref";
