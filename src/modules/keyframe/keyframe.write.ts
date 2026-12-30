// How the module's commands write keys that change what is beside them: smooth keys stay in line, or stop being smooth.
import type { CommandContext } from "@/core";
import {
  animationRef,
  editKeys,
  requireOwner,
  trackAt,
  type KeyEdit,
  type KeyRef,
  type PickedKeys,
} from "@/modules/animation";
import { projectRef, type KeyTrack } from "@/modules/project";
import type { SettleOptions } from "./keyframe.types";
import { settleSmooth } from "./logic/settle";

/**
 * `animation`'s `editKeys`, with the smooth keys settled (`settleSmooth`). With `shapes` the edit is about the
 * curves themselves: none is turned, and a key they leave out of line loses its `smooth`.
 */
export const editSettled = (
  ctx: CommandContext,
  keys: readonly KeyRef[],
  change: (at: PickedKeys) => KeyTrack | undefined,
  { shapes = false } = {},
): Promise<void> =>
  editKeys(ctx, keys, (at) => {
    const next = change(at);
    const given = shapes ? new Set(next?.keys.map(({ id }) => id)) : undefined;
    return next && settleSmooth(at.owner, at.track, next, { given });
  });

/** `animation.write`, settled the same way. */
export async function writeSettled(
  ctx: CommandContext,
  edits: readonly KeyEdit[],
  options?: SettleOptions,
): Promise<void> {
  const api = ctx.require(animationRef);
  const state = ctx.require(projectRef).store.getState();
  const settled = edits.map((edit): KeyEdit => {
    const owner = requireOwner(api, state, edit.ownerId);
    const tracks = Object.entries(edit.tracks).map(([path, next]) => {
      const old = trackAt(owner, path) ?? (next && { ...next, keys: [] });
      return [path, old && next && settleSmooth(owner, old, next, options)] as const;
    });
    return { ...edit, tracks: Object.fromEntries(tracks) };
  });
  await api.write(ctx, settled);
}
