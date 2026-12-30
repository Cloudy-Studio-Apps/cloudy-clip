// The fills of a file: those from before version 9 become one value, and broken ones are dropped.
import { createLogger, isPlainObject } from "@/core";
import { paintSchema, setAnimation, type ProjectState } from "@/modules/project";
import { workspaceConfig } from "../workspace.config";
import type { FillPlace } from "../workspace.types";

const log = createLogger("workspace");
const { oldGradient, brokenSolid } = workspaceConfig.fills;

/** Where a fill is, now (`into`) and up to version 8 (`type`, "color" and "gradient"), by the kind of clip. */
const FILLS = new Map<unknown, FillPlace>([
  ["text", { group: "fill", type: "type", into: "paint" }],
  ["solid", { type: "fillType", into: "fill" }],
]);

/** The plain objects of a record; none when it isn't one. */
function itemsOf(record: unknown): Record<string, unknown>[] {
  return isPlainObject(record) ? Object.values(record).filter(isPlainObject) : [];
}

/** What holds the fill among `values`: its group, or the values themselves. */
function holderOf(values: unknown, { group }: FillPlace): Record<string, unknown> | undefined {
  if (!isPlainObject(values)) return undefined;
  const holder = group === undefined ? values : values[group];
  return isPlainObject(holder) ? holder : undefined;
}

const pathOf = ({ group }: FillPlace, name: string) =>
  group === undefined ? name : `${group}.${name}`;

/** Whether the values of a kind of clip store a fill. */
export function storesFill(kind: unknown, values: unknown): boolean {
  const place = FILLS.get(kind);
  return place !== undefined && holderOf(values, place)?.[place.into] !== undefined;
}

/** Makes one value of the fill in `values`, and tells whether a gradient showed. */
function convertValues(values: unknown, place: FillPlace): boolean {
  const fill = holderOf(values, place);
  if (!fill) return false;
  const { [place.type]: kind, color, gradient } = fill;
  delete fill[place.type];
  delete fill.color;
  delete fill.gradient;
  const isGradient = kind === "gradient";
  // What equals the default wasn't stored: the whole gradient, or on a solid some of its members.
  if (isGradient) fill[place.into] = { ...oldGradient, ...(isPlainObject(gradient) && gradient) };
  else if (typeof color === "string") fill[place.into] = color;
  if (place.group !== undefined && Object.keys(fill).length === 0) {
    delete (values as Record<string, unknown>)[place.group];
  }
  return isGradient;
}

/** Moves the keys of a clip's color to its fill; those that didn't show and those of the type go. */
function convertKeys(clip: Record<string, unknown>, place: FillPlace, isGradient: boolean): void {
  const { animation } = clip;
  if (!isPlainObject(animation)) return;
  const take = (path: string): unknown => {
    const track = animation[path];
    delete animation[path];
    return track;
  };
  const drop = (path: string) => {
    if (take(path) !== undefined) log.warn(`Dropped the keys on "${path}" of clip ${clip.id}.`);
  };
  drop(pathOf(place, place.type));
  if (isGradient) return drop(pathOf(place, "color"));
  const colors = take(pathOf(place, "color"));
  if (isPlainObject(colors)) animation[pathOf(place, place.into)] = { ...colors, blend: "paint" };
}

/**
 * Makes one value of every fill in the raw document of a file up to version 8: text and solid
 * clips with their keys, subtitle styles and library solids. Only plain objects are changed, so a
 * damaged document stays as it is for the check that follows.
 */
export function convertPaint(document: unknown): void {
  if (!isPlainObject(document)) return;
  for (const clip of itemsOf(document.clips)) {
    const place = FILLS.get(clip.kind);
    if (place) convertKeys(clip, place, convertValues(clip.props, place));
  }
  for (const style of itemsOf(document.subtitleStyles)) {
    convertValues(style.props, FILLS.get("text")!);
  }
  for (const solid of itemsOf(document.solids)) convertValues(solid, FILLS.get("solid")!);
}

/** Drops a fill that can't be drawn from the values of a kind of clip, with a warning. */
function checkFill(kind: unknown, values: Record<string, unknown>, where: string): void {
  const place = FILLS.get(kind);
  if (!place) return;
  const holder = holderOf(values, place);
  const [from, name] = holder ? [holder, place.into] : [values, place.group!];
  if (from[name] === undefined || (holder && paintSchema.safeParse(from[name]).success)) return;
  log.warn(`Dropped a broken fill of ${where}.`);
  delete from[name];
}

/**
 * The document without fills that can't be drawn: a gradient without its stops would throw in the
 * library, the preview and the export. The default shows instead.
 */
export function withValidFills(document: ProjectState): ProjectState {
  for (const clip of Object.values(document.clips)) {
    checkFill(clip.kind, clip.props, `clip ${clip.id}`);
    const place = FILLS.get(clip.kind);
    const path = place && pathOf(place, place.into);
    const track = path && clip.animation?.[path];
    if (!track || track.blend === "paint") continue;
    log.warn(`Dropped the keys on "${path}" of clip ${clip.id}: not paints.`);
    delete clip.animation![path];
    setAnimation(clip, clip.animation);
  }
  for (const style of Object.values(document.subtitleStyles ?? {})) {
    checkFill("text", style.props, `subtitle style ${style.id}`);
  }
  for (const solid of Object.values(document.solids)) {
    checkFill("solid", solid as unknown as Record<string, unknown>, `library solid ${solid.id}`);
    solid.fill ??= brokenSolid;
  }
  return document;
}
