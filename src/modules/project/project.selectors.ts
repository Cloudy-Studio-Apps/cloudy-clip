import { CommandFailure, type Micros } from "@/core";
import { projectConfig } from "./project.config";
import type {
  Clip,
  Composition,
  CompositionId,
  Marker,
  ProjectFormat,
  ProjectState,
  Track,
  TrackId,
} from "./project.types";

/** End time of a clip on the timeline. */
export function clipEnd(clip: Clip): Micros {
  return clip.start + clip.duration;
}

/** Length of one frame; never rounds to less, so a frame of time always holds a frame. */
export function frameDuration(format: ProjectFormat): Micros {
  return Math.ceil(1_000_000 / format.fps);
}

/** The composition a track belongs to. */
export function compositionOf(state: ProjectState, track: Track): Composition {
  const composition = state.compositions[track.compositionId];
  if (!composition) throw new Error(`Track "${track.id}" has no composition`);
  return composition;
}

/** The composition, or a `composition.not_found` failure. */
export function requireComposition(state: ProjectState, id: CompositionId): Composition {
  const composition = state.compositions[id];
  if (!composition) {
    throw new CommandFailure("composition.not_found", `No composition with id "${id}"`);
  }
  return composition;
}

/** Format of the composition a track belongs to. */
export function formatOfTrack(state: ProjectState, trackId: TrackId): ProjectFormat {
  const track = state.tracks[trackId];
  return (track && state.compositions[track.compositionId]?.format) ?? projectConfig.format;
}

/** Format of the composition a clip sits in. */
export function formatOf(state: ProjectState, clip: Clip): ProjectFormat {
  return formatOfTrack(state, clip.trackId);
}

/** Clips of one composition, track by track. */
export function compositionClips(state: ProjectState, compositionId: CompositionId): Clip[] {
  return orderedTracks(state, compositionId).flatMap((track) => trackClips(state, track));
}

/** Where a composition's content ends: the end of its last clip. */
export function compositionContent(state: ProjectState, compositionId: CompositionId): Micros {
  let end = 0;
  for (const clip of compositionClips(state, compositionId)) end = Math.max(end, clipEnd(clip));
  return end;
}

/** Clips that play a composition, wherever they sit. */
export function placementsOf(state: ProjectState, compositionId: CompositionId): Clip[] {
  return Object.values(state.clips).filter((clip) => clip.compositionRef === compositionId);
}

/** Clips of a track, in timeline order. */
export function trackClips(state: ProjectState, track: Track): Clip[] {
  const clips: Clip[] = [];
  for (const id of track.clipIds) {
    const clip = state.clips[id];
    if (clip) clips.push(clip);
  }
  return clips;
}

/** A composition's tracks in display order (top to bottom). */
export function orderedTracks(state: ProjectState, compositionId: CompositionId): Track[] {
  const tracks: Track[] = [];
  for (const id of state.compositions[compositionId]?.trackOrder ?? []) {
    const track = state.tracks[id];
    if (track) tracks.push(track);
  }
  return tracks;
}

/**
 * Whether a clip plays its file's time, so its length is bounded by it and `sourceIn` moves when
 * trimmed or split. Images, held frames and elements without a file have no time of their own.
 */
export function followsFileTime(state: Pick<ProjectState, "media">, clip: Clip): boolean {
  if (clip.compositionRef !== undefined) return true;
  if (clip.mediaId === undefined || clip.speed?.rate === 0) return false;
  return state.media[clip.mediaId]?.kind !== "image";
}

/** Whether any clip uses the media. */
export function isMediaInUse(state: ProjectState, mediaId: string): boolean {
  return Object.values(state.clips).some((clip) => clip.mediaId === mediaId);
}

/** The markers of a composition, by time (ties by id, so the order never flickers). */
export function compositionMarkers(
  state: Pick<ProjectState, "markers">,
  compositionId: CompositionId,
): Marker[] {
  return Object.values(state.markers)
    .filter((marker) => marker.compositionId === compositionId)
    .sort((a, b) => a.time - b.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** What a message calls a clip: its file's name in quotes, or "a clip" when it has none. */
export function clipName(state: Pick<ProjectState, "media">, clip: Pick<Clip, "mediaId">): string {
  const name = clip.mediaId === undefined ? undefined : state.media[clip.mediaId]?.name;
  return name === undefined ? "a clip" : `"${name}"`;
}
