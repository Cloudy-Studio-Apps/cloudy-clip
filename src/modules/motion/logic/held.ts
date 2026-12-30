import type { Clip } from "@/modules/project";

/**
 * A clip without a motion that only stands still (a Freeze frame's): there is no part of it to show or change,
 * and a new one starts fresh.
 */
export const withoutHeld = (clip: Clip): Clip =>
  clip.motion?.held ? { ...clip, motion: undefined } : clip;
