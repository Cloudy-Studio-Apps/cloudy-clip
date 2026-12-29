import { defineKeyOwner, keyField, type KeyOwner, type KeyOwnerKind } from "@/modules/animation";
import {
  VOLUME_DB_MAX,
  VOLUME_DB_MIN,
  compositionMixOf,
  formatOfTrack,
  frameDuration,
  trackMixOf,
  type CompositionId,
  type ProjectState,
} from "@/modules/project";
import { lineDb } from "./logic/automation";
import type { LineKind, LineRef, LineTarget } from "./sound.line.types";
import { writeComposition, writeTrack } from "./sound.mix.write";

/** The path of a volume line's keys: on an audio track, and on a composition for its master. */
export const LINE_PATHS = { track: "mix.volumeDb", master: "master.volumeDb" } as const;

/** Whose keys a volume line is and on which path; the master's belongs to `compositionId`. */
export function lineRef(target: LineTarget, compositionId: CompositionId): LineRef {
  return target === "master"
    ? { ownerId: compositionId, path: LINE_PATHS.master }
    : { ownerId: target, path: LINE_PATHS.track };
}

/**
 * Makes the owner of one kind of volume line: keys on timeline time, from 0 with no end, 0 dB
 * without any. The line is the one of the mix in use (A or B), and a line without keys isn't stored.
 */
function lineOwner({ kind, ids, path, find, line, store }: LineKind): KeyOwnerKind {
  const fields = [
    keyField.number({
      path,
      label: "Volume",
      section: "Mixer",
      range: { min: VOLUME_DB_MIN, max: VOLUME_DB_MAX },
      display: { unit: "dB" },
      loops: false,
      firstEase: "linear",
      read: () => 0,
      // Without a line the fader's own volume is what sounds: there is nothing to keep.
      commitStatic: async () => {},
    }),
  ];
  const ownerOf = (state: ProjectState, id: string): KeyOwner | undefined => {
    const found = find(state, id);
    if (!found) return undefined;
    const track = line(state, id);
    return {
      id,
      kind,
      label: found.label,
      sound: true,
      animation: track ? { [path]: track } : {},
      start: 0,
      end: Number.MAX_SAFE_INTEGER,
      frame: frameDuration(found.format),
      fps: found.format.fps,
      toKeyTime: (time) => time,
      toTimeline: (t) => t,
      fields,
      read: (_field, time) => lineDb(track, time),
      write: (draft, animation) => store(draft, id, animation?.[path]),
    };
  };
  return defineKeyOwner({
    kind,
    ids,
    find: ownerOf,
    animated: (state, compositionId) =>
      [...(state.compositions[compositionId]?.trackOrder ?? []), compositionId].flatMap((id) => {
        const owner = ownerOf(state, id);
        return owner?.animation[path]?.keys.length ? [owner] : [];
      }),
  });
}

/** The volume lines of audio tracks (`TrackMix.volumeLine`), by track id. */
export const trackLines = lineOwner({
  kind: "sound.track",
  ids: "an audio track id",
  path: LINE_PATHS.track,
  find(state, id) {
    const track = state.tracks[id];
    return track?.kind === "audio"
      ? { label: track.name, format: formatOfTrack(state, id) }
      : undefined;
  },
  line: (state, id) => state.tracks[id]?.mix?.volumeLine,
  store(draft, id, line) {
    const track = draft.tracks[id]!;
    const mix = { ...trackMixOf(track) };
    if (line) mix.volumeLine = line;
    else delete mix.volumeLine;
    writeTrack(track, mix);
  },
});

/** The volume lines of masters (`MasterMix.volumeLine`), by composition id. */
export const masterLines = lineOwner({
  kind: "sound.master",
  ids: "a composition id, for its master",
  path: LINE_PATHS.master,
  find(state, id) {
    // Ids come from agents, and this record also answers to what every object has.
    if (!Object.hasOwn(state.compositions, id)) return undefined;
    return { label: "Master", format: state.compositions[id]!.format };
  },
  line: (state, id) => compositionMixOf(state.compositions[id]!).master.volumeLine,
  store(draft, id, line) {
    const composition = draft.compositions[id]!;
    const mix = compositionMixOf(composition);
    writeComposition(composition, { ...mix, master: { ...mix.master, volumeLine: line } });
  },
});
