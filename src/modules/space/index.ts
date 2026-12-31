/**
 * Space module: clips that turn, tilt and move in depth.
 * @module space
 */
/** The `space` shared group (turn, tilt, depth), edited with `element.setProps`. */
export { spaceGroup } from "./space.group";
export type { SpaceApi } from "./space.types";

/** Module definition, loaded by the app shell. */
export { spaceModule } from "./space.module";
/** Handle for `require(spaceRef)` / `useModule(spaceRef)`. */
export { spaceRef } from "./space.ref";
