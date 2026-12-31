import { cornerOf, type KeyEase, type KeyTrack, type ProjectState } from "@/modules/project";
import { storesFill } from "./format.paint";
import { keyTracks } from "./format.tracks";
import { workspaceConfig } from "../workspace.config";

/** Whether any text has animations, which only version 11 knows. */
function usesTextAnimations(document: ProjectState): boolean {
  return Object.values(document.clips).some(
    ({ kind, props: { animations } }) =>
      kind === "text" && Array.isArray(animations) && animations.length > 0,
  );
}

/** Whether any clip has an In, an Out or a Loop, which only version 10 knows. */
function usesMotion(document: ProjectState): boolean {
  return Object.values(document.clips).some((clip) => clip.motion);
}

/** Whether a fill is stored anywhere, or keyed, which only version 9 knows as one value. */
function usesPaints(document: ProjectState): boolean {
  if (
    Object.keys(document.solids).length > 0 ||
    Object.values(document.clips).some((clip) => storesFill(clip.kind, clip.props)) ||
    Object.values(document.subtitleStyles ?? {}).some((style) => storesFill("text", style.props))
  ) {
    return true;
  }
  for (const [holder, name] of keyTracks(document)) {
    if ((holder as Record<string, KeyTrack>)[name]!.blend === "paint") return true;
  }
  return false;
}

/**
 * Curves only version 8 knows; so are a `bezier` with a handle past its segment and a hold that
 * jumps early.
 */
const NEW_EASES: readonly KeyEase["kind"][] = ["value", "spring", "steps", "curve"];

function isNewEase(ease: KeyEase | undefined): boolean {
  if (ease?.kind === "bezier") return ease.x1 > 1 || ease.x2 < 0;
  return ease !== undefined && (NEW_EASES.includes(ease.kind) || (cornerOf(ease) ?? 1) < 1);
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
  { version: workspaceConfig.versions.current, uses: usesTextAnimations },
  { version: workspaceConfig.versions.motion, uses: usesMotion },
  { version: workspaceConfig.versions.fills, uses: usesPaints },
  { version: workspaceConfig.versions.curves, uses: usesNewKeys },
  { version: workspaceConfig.versions.subtitles, uses: usesSubtitles },
  { version: workspaceConfig.versions.masks, uses: usesMasks },
  { version: workspaceConfig.versions.paths, uses: usesPaths },
  { version: workspaceConfig.versions.graded, uses: usesGrades },
  { version: workspaceConfig.versions.animated, uses: isAnimated },
];

/** The oldest version that holds all the document uses, so an app from before the rest opens it. */
export function versionOf(document: ProjectState): number {
  return (
    VERSIONS.find(({ uses }) => uses(document))?.version ?? workspaceConfig.versions.unanimated
  );
}
