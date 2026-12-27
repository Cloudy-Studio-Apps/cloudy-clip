import type { KeyEase, KeyTrack, ProjectState } from "@/modules/project";
import { keyTracks } from "./format.tracks";

/** Bump when the document changes shape, and teach `decodeProject` to upgrade the older one. */
export const VERSION = 8;
/** What a project with subtitles but none of the newer keys is saved as, so an older app still opens it. */
const SUBTITLES_VERSION = 7;
/** What a project with masks but no subtitles is saved as, so an older app still opens it. */
const MASKS_VERSION = 6;
/** What a project with motion paths but no masks is saved as, so an older app still opens it. */
const PATHS_VERSION = 5;
/** What a project with grades but no motion paths is saved as, so an older app still opens it. */
const GRADED_VERSION = 4;
/** What a project with keys but no grades is saved as, so an older app still opens it. */
const ANIMATED_VERSION = 3;
/** What a project without keys or grades is saved as, so an older app still opens it. */
const UNANIMATED_VERSION = 2;

/** Curves only version 8 knows; so is a `bezier` with a handle past its segment. */
const NEW_EASES: readonly KeyEase["kind"][] = ["value", "spring", "steps", "curve"];

function isNewEase(ease: KeyEase | undefined): boolean {
  if (ease?.kind === "bezier") return ease.x1 > 1 || ease.x2 < 0;
  return ease !== undefined && NEW_EASES.includes(ease.kind);
}

/** Whether any track uses a kind of value, loop or curve that only version 8 knows. */
function usesNewKeys(document: ProjectState): boolean {
  for (const [holder, name] of keyTracks(document)) {
    const track = (holder as Record<string, KeyTrack>)[name]!;
    if (
      track.blend === "mix" ||
      track.before !== undefined ||
      track.after === "offset" ||
      track.wrap !== undefined ||
      track.bounded ||
      track.keys.some((key) => isNewEase(key.ease))
    ) {
      return true;
    }
  }
  return false;
}

/** Whether the document has subtitle styles or a marked clip, which only version 7 knows. */
function usesSubtitles(document: ProjectState): boolean {
  return (
    Object.keys(document.subtitleStyles ?? {}).length > 0 ||
    Object.values(document.clips).some((clip) => clip.subtitle) ||
    Object.values(document.compositions).some((composition) => composition.subtitleStyleOrder)
  );
}

/** Whether any clip has masks or a matte, which only version 6 knows. */
function usesMasks(document: ProjectState): boolean {
  return Object.values(document.clips).some((clip) => clip.masks || clip.matte);
}

/** Whether the document has motion paths or a clip following one, which only version 5 knows. */
function usesPaths(document: ProjectState): boolean {
  return (
    Object.keys(document.paths ?? {}).length > 0 ||
    Object.values(document.clips).some((clip) => clip.follow)
  );
}

/** Whether any clip has keys, which only version 3 knows. */
function isAnimated(document: ProjectState): boolean {
  return Object.values(document.clips).some(
    (clip) => clip.animation && Object.keys(clip.animation).length > 0,
  );
}

/** Whether the document uses grade data, which only version 4 knows. */
function usesGrades(document: ProjectState): boolean {
  const filled = (record: object | undefined) => !!record && Object.keys(record).length > 0;
  return (
    Object.values(document.clips).some(
      (clip) => clip.grade || clip.gradeVersions || clip.gradeVersion || clip.gradeGroup,
    ) ||
    Object.values(document.compositions).some((composition) => composition.grade) ||
    filled(document.gradeGroups) ||
    filled(document.luts) ||
    filled(document.stills)
  );
}

/** Each version that added something, newest first, with whether a document uses it. */
const VERSIONS = [
  { version: VERSION, uses: usesNewKeys },
  { version: SUBTITLES_VERSION, uses: usesSubtitles },
  { version: MASKS_VERSION, uses: usesMasks },
  { version: PATHS_VERSION, uses: usesPaths },
  { version: GRADED_VERSION, uses: usesGrades },
  { version: ANIMATED_VERSION, uses: isAnimated },
];

/** The oldest version that holds all the document uses, so an app from before the rest opens it. */
export function versionOf(document: ProjectState): number {
  return VERSIONS.find(({ uses }) => uses(document))?.version ?? UNANIMATED_VERSION;
}
