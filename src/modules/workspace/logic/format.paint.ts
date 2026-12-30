// Files up to version 8: a fill was a type, a color and a gradient. It becomes one value, a paint.
import { createLogger, isPlainObject } from "@/core";
import { DEFAULT_GRADIENT } from "@/modules/element";
import type { OldFill } from "../workspace.types";

const log = createLogger("workspace");

/** Where files up to version 8 keep a fill, by the kind of clip. */
const OLD_FILLS = new Map<unknown, OldFill>([
  ["text", { group: "fill", type: "type", into: "paint" }],
  ["solid", { type: "fillType", into: "fill" }],
]);
const TEXT = OLD_FILLS.get("text")!;
const SOLID = OLD_FILLS.get("solid")!;

/** The plain objects of a record; none when it isn't one. */
function itemsOf(record: unknown): Record<string, unknown>[] {
  return isPlainObject(record) ? Object.values(record).filter(isPlainObject) : [];
}

/** Makes one value of the fill in `values`, and tells whether a gradient showed. */
function convertValues(values: unknown, { group, type, into }: OldFill): boolean {
  if (!isPlainObject(values)) return false;
  const fill = group === undefined ? values : values[group];
  if (!isPlainObject(fill)) return false;
  const { [type]: kind, color, gradient } = fill;
  delete fill[type];
  delete fill.color;
  delete fill.gradient;
  const isGradient = kind === "gradient";
  // What equals the default wasn't stored: the whole gradient, or on a solid some of its members.
  if (isGradient) fill[into] = { ...DEFAULT_GRADIENT, ...(isPlainObject(gradient) && gradient) };
  else if (typeof color === "string") fill[into] = color;
  if (group !== undefined && Object.keys(fill).length === 0) delete values[group];
  return isGradient;
}

/** Moves the keys of a clip's color to its fill; those that didn't show and those of the type go. */
function convertKeys(clip: Record<string, unknown>, old: OldFill, isGradient: boolean): void {
  const { animation } = clip;
  if (!isPlainObject(animation)) return;
  const pathOf = (name: string) => (old.group === undefined ? name : `${old.group}.${name}`);
  const take = (path: string): unknown => {
    const track = animation[path];
    delete animation[path];
    return track;
  };
  const drop = (path: string) => {
    if (take(path) !== undefined) log.warn(`Dropped the keys on "${path}" of clip ${clip.id}.`);
  };
  drop(pathOf(old.type));
  if (isGradient) return drop(pathOf("color"));
  const colors = take(pathOf("color"));
  if (isPlainObject(colors)) animation[pathOf(old.into)] = { ...colors, blend: "paint" };
}

/**
 * Makes one value of every fill in the raw document of a file up to version 8: text and solid
 * clips with their keys, subtitle styles and library solids. Only plain objects are changed, so a
 * damaged document stays as it is for the check that follows.
 */
export function convertPaint(document: unknown): void {
  if (!isPlainObject(document)) return;
  for (const clip of itemsOf(document.clips)) {
    const old = OLD_FILLS.get(clip.kind);
    if (old) convertKeys(clip, old, convertValues(clip.props, old));
  }
  for (const style of itemsOf(document.subtitleStyles)) convertValues(style.props, TEXT);
  for (const solid of itemsOf(document.solids)) convertValues(solid, SOLID);
}
