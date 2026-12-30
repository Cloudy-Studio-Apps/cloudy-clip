import { z } from "zod";
import { CommandFailure, createLogger, isPlainObject } from "@/core";
import {
  clipMotionSchema,
  gradeSchema,
  MARKER_COLORS,
  MASK_RANGES,
  PATH_REPEATS,
  projectConfig,
  validateGrade,
  type ClipGrade,
  type ProjectState,
  isUnder,
  setAnimation,
} from "@/modules/project";
import type { ProjectEnvelope } from "../workspace.types";
import { convertPaint, withValidFills } from "./format.paint";
import { withValidTracks } from "./format.tracks";
import { versionOf } from "./format.versions";
import { workspaceConfig } from "../workspace.config";

const log = createLogger("workspace");

const envelope = z.object({
  format: z.literal(workspaceConfig.file.format),
  version: z.number().int().positive(),
  document: z.unknown(),
});

const range = (field: keyof typeof MASK_RANGES & string) =>
  z.number().min(MASK_RANGES[field]!.min).max(MASK_RANGES[field]!.max);

const pathPoint = z.strictObject({
  x: z.number(),
  y: z.number(),
  inX: z.number(),
  inY: z.number(),
  outX: z.number(),
  outY: z.number(),
});

const maskShape = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("rectangle"),
    width: range("width"),
    height: range("height"),
    roundness: range("roundness"),
  }),
  z.strictObject({ kind: z.literal("ellipse"), width: range("width"), height: range("height") }),
  z.strictObject({
    kind: z.literal("star"),
    width: range("width"),
    height: range("height"),
    points: range("points"),
    inner: range("inner"),
  }),
  z.strictObject({ kind: z.literal("heart"), width: range("width"), height: range("height") }),
  z.strictObject({ kind: z.literal("linear") }),
  z.strictObject({ kind: z.literal("mirror"), width: range("width") }),
  z.strictObject({
    kind: z.literal("path"),
    scale: range("scale"),
    points: z.record(z.string(), pathPoint),
    pointOrder: z.array(z.string()),
  }),
  z.strictObject({
    kind: z.literal("auto"),
    prompts: z.array(
      z.strictObject({
        at: z.number().int().min(0),
        points: z.array(z.strictObject({ x: z.number(), y: z.number(), include: z.boolean() })),
        box: z
          .strictObject({
            x: z.number(),
            y: z.number(),
            width: z.number(),
            height: z.number(),
          })
          .optional(),
      }),
    ),
    range: z.strictObject({ from: z.number().int(), to: z.number().int() }).nullable(),
    quality: z.enum(["faster", "better"]),
    refine: z.strictObject({
      consistency: z.number().int(),
      cleanup: z.number().int(),
      edge: z.number().int(),
    }),
  }),
]);

const clipMask = z.strictObject({
  id: z.string(),
  name: z.string(),
  color: z.enum(MARKER_COLORS),
  on: z.literal(false).optional(),
  mode: z.enum(["add", "subtract", "intersect", "difference"]),
  invert: z.literal(true).optional(),
  opacity: range("opacity"),
  feather: range("feather"),
  expansion: range("expansion"),
  x: range("x"),
  y: range("y"),
  rotation: z.number(),
  shape: maskShape,
});

const clipMatte = z.strictObject({
  trackId: z.string(),
  by: z.enum(["alpha", "luma"]),
  invert: z.literal(true).optional(),
});

const clipFollow = z.looseObject({
  repeat: z.enum(PATH_REPEATS),
  laps: z.number().int().min(1).max(projectConfig.path.maxLaps),
});

const size = z.object({ width: z.number(), height: z.number(), fps: z.number() });

// Loose: what's checked is what the policy's `validate` reads. Elements keep their own values.
const documentSchema = z.looseObject({
  description: z.string().optional(),
  compositions: z.record(
    z.string(),
    z.looseObject({
      id: z.string(),
      name: z.string(),
      format: size,
      background: z.string(),
      duration: z.number(),
      extendToFit: z.boolean(),
      trackOrder: z.array(z.string()),
      subtitleStyleOrder: z.array(z.string()).optional(),
    }),
  ),
  compositionOrder: z.array(z.string()),
  mainCompositionId: z.string().nullable(),
  media: z.record(
    z.string(),
    z.looseObject({
      id: z.string(),
      name: z.string(),
      path: z.string(),
      kind: z.enum(["video", "audio", "image"]),
      size: z.number(),
    }),
  ),
  mediaOrder: z.array(z.string()),
  // Version 1 had no bins or solids: such a file opens with none.
  bins: z
    .record(
      z.string(),
      z.looseObject({ id: z.string(), name: z.string(), parentId: z.string().nullable() }),
    )
    .default({}),
  binOrder: z.array(z.string()).default([]),
  solids: z
    .record(
      z.string(),
      z.looseObject({
        id: z.string(),
        name: z.string(),
        width: z.number().optional(),
        height: z.number().optional(),
      }),
    )
    .default({}),
  solidOrder: z.array(z.string()).default([]),
  tracks: z.record(
    z.string(),
    z.looseObject({
      id: z.string(),
      compositionId: z.string(),
      kind: z.enum(["video", "audio"]),
      name: z.string(),
      clipIds: z.array(z.string()),
      muted: z.boolean(),
      hidden: z.boolean(),
    }),
  ),
  clips: z.record(
    z.string(),
    z.looseObject({
      id: z.string(),
      trackId: z.string(),
      kind: z.string(),
      start: z.number(),
      sourceIn: z.number(),
      duration: z.number(),
      props: z.record(z.string(), z.unknown()),
      masks: z.record(z.string(), clipMask).optional(),
      maskOrder: z.array(z.string()).optional(),
      matte: clipMatte.optional(),
      follow: clipFollow.optional(),
      subtitle: z.strictObject({ styleId: z.string() }).optional(),
    }),
  ),
  junctions: z.record(
    z.string(),
    z.looseObject({
      id: z.string(),
      kind: z.string(),
      trackId: z.string(),
      leftClipId: z.string(),
      rightClipId: z.string(),
      duration: z.number(),
      props: z.record(z.string(), z.unknown()),
    }),
  ),
  // Files from before markers open with none.
  markers: z
    .record(
      z.string(),
      z.looseObject({
        id: z.string(),
        compositionId: z.string(),
        time: z.number(),
        note: z.string(),
        color: z.enum(MARKER_COLORS),
      }),
    )
    .default({}),
  // Files from before paths open with none.
  paths: z
    .record(
      z.string(),
      z.looseObject({
        id: z.string(),
        compositionId: z.string(),
        name: z.string(),
        closed: z.boolean(),
        points: z
          .array(
            z.looseObject({
              x: z.number(),
              y: z.number(),
              inX: z.number(),
              inY: z.number(),
              outX: z.number(),
              outY: z.number(),
            }),
          )
          .min(2),
        delay: z.number().int().min(0),
      }),
    )
    .optional(),
  pathDelay: z.number().int().min(0).optional(),
  subtitleStyles: z
    .record(
      z.string(),
      z.looseObject({
        id: z.string(),
        compositionId: z.string(),
        name: z.string(),
        color: z.enum(MARKER_COLORS),
        props: z.record(z.string(), z.unknown()),
        position: z.object({ x: z.number(), y: z.number() }),
      }),
    )
    .optional(),
});

/** `holder.grade` when it passes `gradeSchema` and `validateGrade`; else it is dropped with a warning. */
function checkGrade(holder: { grade?: ClipGrade }, where: string): void {
  if (holder.grade === undefined) return;
  const result = gradeSchema.safeParse(holder.grade);
  const problem = result.success ? validateGrade(holder.grade) : result.error.issues[0];
  if (!problem) return;
  log.warn(`Dropped a broken grade on ${where}.`, problem);
  delete holder.grade;
}

/** Every grade in the document checked; a broken one is dropped and the file still opens. */
function withValidGrades(document: ProjectState): ProjectState {
  for (const clip of Object.values(document.clips)) {
    checkGrade(clip, `clip ${clip.id}`);
    for (const [name, stored] of Object.entries(clip.gradeVersions ?? {})) {
      checkGrade(stored, `version "${name}" of clip ${clip.id}`);
    }
  }
  for (const composition of Object.values(document.compositions)) {
    checkGrade(composition, `composition ${composition.id}`);
  }
  for (const group of Object.values(document.gradeGroups ?? {})) {
    checkGrade(group, `group ${group.id}`);
  }
  for (const still of Object.values(document.stills ?? {})) {
    checkGrade(still, `still ${still.id}`);
  }
  return document;
}

/**
 * The document without follows it can't play: a clip following a missing path, or a path of
 * another composition, stops following (and loses its Progress keys) with a warning.
 */
function withValidFollows(document: ProjectState): ProjectState {
  for (const clip of Object.values(document.clips)) {
    if (!clip.follow) continue;
    const path = document.paths?.[clip.follow.pathId];
    const home = document.tracks[clip.trackId]?.compositionId;
    if (path && path.compositionId === home) continue;
    log.warn(`Clip ${clip.id} followed a path it can't; it no longer follows one.`);
    delete clip.follow;
    if (!clip.animation) continue;
    for (const key of Object.keys(clip.animation)) {
      if (isUnder(key, "follow")) delete clip.animation[key];
    }
    setAnimation(clip, clip.animation);
  }
  return document;
}

/** The document without mattes naming a track that isn't there: such a clip shows unmatted, with a warning. */
function withValidMattes(document: ProjectState): ProjectState {
  for (const clip of Object.values(document.clips)) {
    if (!clip.matte || document.tracks[clip.matte.trackId]) continue;
    log.warn(`Clip ${clip.id} had a matte from a missing track; it no longer has one.`);
    delete clip.matte;
  }
  return document;
}

/** The document without the In, Out, Loop, cut or stand it can't read, each dropped alone with a warning. */
function withValidMotion(document: ProjectState): ProjectState {
  for (const clip of Object.values(document.clips)) {
    if (clip.motion === undefined) continue;
    const parts = isPlainObject(clip.motion) ? Object.entries(clip.motion) : [];
    const valid = parts.filter(([part, block]) => {
      const result = clipMotionSchema.safeParse({ [part]: block });
      if (!result.success) {
        log.warn(`Dropped a broken motion, "${part}" of clip ${clip.id}.`, result.error.issues[0]);
      }
      return result.success;
    });
    if (valid.some(([part]) => part !== "cut" && part !== "held"))
      clip.motion = Object.fromEntries(valid);
    else delete clip.motion;
  }
  return document;
}

/**
 * The text of a project file, as the oldest version that holds all the document uses
 * (`versionOf`), so a project that never used something opens in an app from before it.
 */
export function encodeProject(document: ProjectState, appVersion: string, now: Date): string {
  const file: ProjectEnvelope = {
    format: workspaceConfig.file.format,
    version: versionOf(document),
    appVersion,
    savedAt: now.toISOString(),
    document,
  };
  return JSON.stringify(file);
}

/**
 * Reads a project file of any version up to 10; the fills of one before 9 become one value (`convertPaint`). Throws `workspace.not_a_project`,
 * `workspace.too_new` or `workspace.damaged`. Key tracks without keys are dropped, and so is a track that can't play, a grade that fails `gradeSchema`, a follow whose path is missing or in another composition, a matte whose track is missing, a part of a clip's motion that fails `clipMotionSchema` and a fill that can't be drawn (with a warning). The document's
 * rules are checked when it replaces the store.
 */
export function decodeProject(text: string): ProjectState {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new CommandFailure("workspace.not_a_project", "This isn't a Cloudy Clip project.");
  }
  const file = envelope.safeParse(json);
  if (!file.success) {
    throw new CommandFailure("workspace.not_a_project", "This isn't a Cloudy Clip project.");
  }
  if (file.data.version > workspaceConfig.versions.current) {
    throw new CommandFailure(
      "workspace.too_new",
      "This project was saved by a newer Cloudy Clip. Update the app to open it.",
    );
  }
  if (file.data.version < workspaceConfig.versions.fills) convertPaint(file.data.document);
  const document = documentSchema.safeParse(file.data.document);
  if (!document.success) {
    throw new CommandFailure("workspace.damaged", "This project file is damaged.");
  }
  return withValidMotion(
    withValidMattes(
      withValidFollows(
        withValidGrades(withValidFills(withValidTracks(document.data as unknown as ProjectState))),
      ),
    ),
  );
}
