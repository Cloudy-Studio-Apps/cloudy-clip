import { createId, createLogger, isPlainObject } from "@/core";
import {
  keyTrackSchema,
  minimizeCompositionMix,
  minimizeMaster,
  minimizeTrackMix,
  setAnimation,
  type Clip,
  type KeyTrack,
  type ProjectState,
} from "@/modules/project";

const log = createLogger("workspace");

/**
 * Every place a key track is stored, as what holds it and under which name: clips, stored grade
 * versions, and the volume lines of tracks and masters in both mixes of a composition. The file
 * isn't checked this deep, so anything may be missing or of another shape.
 */
export function* keyTracks(document: ProjectState) {
  function* animated(holder: { animation?: Record<string, KeyTrack> }, where: string) {
    const { animation } = holder;
    if (!isPlainObject(animation)) return;
    for (const path of Object.keys(animation)) {
      yield [animation, path, `"${path}" of ${where}`] as const;
    }
  }
  function* lined(mix: unknown, where: string) {
    if (isPlainObject(mix) && mix.volumeLine !== undefined) {
      yield [mix, "volumeLine", `the volume line of ${where}`] as const;
    }
  }
  for (const clip of Object.values(document.clips)) {
    yield* animated(clip, `clip ${clip.id}`);
    for (const [name, stored] of Object.entries(clip.gradeVersions ?? {})) {
      if (isPlainObject(stored)) yield* animated(stored, `version "${name}" of clip ${clip.id}`);
    }
  }
  for (const track of Object.values(document.tracks)) yield* lined(track.mix, `track ${track.id}`);
  for (const { id, mix } of Object.values(document.compositions)) {
    yield* lined(mix?.master, `the master of composition ${id}`);
    yield* lined(mix?.otherMix?.master, `the other master of composition ${id}`);
    for (const [trackId, other] of Object.entries(mix?.otherMix?.tracks ?? {})) {
      yield* lined(other, `track ${trackId} in the other mix`);
    }
  }
}

/** Why a stored track can't play, or undefined when it can. */
function problemOf(name: string, track: unknown): unknown {
  try {
    const result = keyTrackSchema.safeParse(track);
    if (!result.success) return result.error.issues[0];
    // The mixdown reads a volume line as numbers.
    if (name === "volumeLine" && result.data.blend !== "number") return "Not a number track";
    return undefined;
  } catch (error) {
    // A value nested too deep overflows the stack in the check.
    return error;
  }
}

/** Removes the mixes that a dropped volume line leaves at their defaults, which are never stored. */
function minimizeMixes(document: ProjectState, dropped: ReadonlySet<unknown>): void {
  for (const track of Object.values(document.tracks)) {
    if (track.mix && dropped.has(track.mix) && !minimizeTrackMix(track.mix)) delete track.mix;
  }
  for (const composition of Object.values(document.compositions)) {
    const { mix } = composition;
    if (!mix) continue;
    const other = mix.otherMix;
    let changed = dropped.has(mix.master);
    for (const [trackId, trackMix] of Object.entries(other?.tracks ?? {})) {
      if (!dropped.has(trackMix)) continue;
      changed = true;
      if (!minimizeTrackMix(trackMix)) delete other!.tracks[trackId];
    }
    if (other && dropped.has(other.master)) {
      changed = true;
      other.master = minimizeMaster(other.master);
    }
    if (!changed || !isPlainObject(mix.master)) continue;
    const next = minimizeCompositionMix(mix);
    if (next) composition.mix = next;
    else delete composition.mix;
  }
}

/** Removes the grade versions the app can't read, and the field when none is left. */
function dropBrokenVersions(clip: Clip): void {
  if (clip.gradeVersions === undefined) return;
  const versions: Record<string, unknown> = isPlainObject(clip.gradeVersions)
    ? clip.gradeVersions
    : {};
  for (const [name, version] of Object.entries(versions)) {
    if (isPlainObject(version)) continue;
    log.warn(`Dropped a broken grade version, "${name}" of clip ${clip.id}.`, version);
    delete versions[name];
  }
  if (Object.keys(versions).length === 0) delete clip.gradeVersions;
}

/**
 * The document without key tracks it can't play, each with a warning; one with no keys goes without
 * one. Keys out of order are sorted first, keeping the order of those that share a time, and a key
 * without an id of its own gets one, since commands name keys by it.
 */
export function withValidTracks(document: ProjectState): ProjectState {
  const dropped = new Set<unknown>();
  for (const [holder, name, where] of keyTracks(document)) {
    const tracks = holder as Record<string, unknown>;
    const track = tracks[name];
    const keys: KeyTrack["keys"] | undefined =
      isPlainObject(track) && Array.isArray(track.keys) ? track.keys : undefined;
    keys?.sort((a, b) => a?.t - b?.t);
    const empty = keys?.length === 0;
    const problem = empty ? undefined : problemOf(name, track);
    if (!empty && problem === undefined) {
      const ids = new Set<string>();
      for (const key of keys!) {
        if (typeof key.id !== "string" || !key.id || ids.has(key.id)) key.id = createId("key");
        ids.add(key.id);
      }
      continue;
    }
    if (problem !== undefined) log.warn(`Dropped a broken key track, ${where}.`, problem);
    delete tracks[name];
    dropped.add(holder);
  }
  for (const clip of Object.values(document.clips)) {
    dropBrokenVersions(clip);
    for (const holder of [clip, ...Object.values(clip.gradeVersions ?? {})]) {
      const { animation } = holder as { animation?: Record<string, KeyTrack> };
      setAnimation(holder, isPlainObject(animation) ? animation : undefined);
    }
  }
  minimizeMixes(document, dropped);
  return document;
}
