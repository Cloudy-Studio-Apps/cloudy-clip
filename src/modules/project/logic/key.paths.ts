/** The key paths code names itself. Any other path comes from a field. */
export const KEY_PATHS = {
  volume: "sound.volumeDb",
  pan: "sound.pan",
  speed: "speed.rate",
  x: "transform.x",
  y: "transform.y",
  scale: "transform.scale",
  rotation: "transform.rotation",
  turn: "space.turn",
  tilt: "space.tilt",
  depth: "space.depth",
  progress: "follow.progress",
} as const;

/** Whether `path` is `parent` or something inside it: `isUnder("sound.pan", "sound")`. */
export function isUnder(path: string, parent: string): boolean {
  return path === parent || path.startsWith(`${parent}.`);
}
