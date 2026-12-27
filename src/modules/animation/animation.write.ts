import { deepEqual, type CommandContext } from "@/core";
import {
  inRange,
  projectRef,
  type Keyframe,
  type KeyTrack,
  type KeyValue,
  type ProjectState,
} from "@/modules/project";
import { checkKeyValue, invalidValue, requireField, requireOwner } from "./animation.guards";
import type { AnimationApi, KeyEdit, KeyOwner, OwnerPlan } from "./animation.types";
import { trackAt } from "./logic/track";

/**
 * The track as it is stored, its keys in order; one that couldn't be read back is refused. Values
 * the owner's track already has pass whatever the field says, so an old one past its range never
 * blocks an edit, and neither does a path that can't be keyed any more.
 */
function checkedTrack(api: AnimationApi, owner: KeyOwner, path: string, track: KeyTrack): KeyTrack {
  const refuse = (why: string, keyId?: string) =>
    invalidValue(path, why, { ownerId: owner.id, ...(keyId !== undefined && { keyId }) });
  const current = trackAt(owner, path);
  const field = current ? api.field(owner, path) : requireField(api, owner, path);
  const { blend } = track;
  if (blend !== field?.blend && blend !== current?.blend) throw refuse(`can't hold ${blend} keys`);

  // Under another blend the old values mean nothing.
  const known = current?.blend === blend ? current.keys : [];
  const byId = new Map(known.map((key) => [key.id, key]));
  const stored = ({ id, value }: Keyframe): KeyValue => {
    const same = (old: Keyframe) => deepEqual(old.value, value);
    const own = byId.get(id);
    if (own && same(own)) return own.value;
    try {
      const target = requireField(api, owner, path);
      if (target.blend !== blend) throw refuse(`takes ${target.blend} keys, not ${blend}`, id);
      return checkKeyValue(target, value, { ownerId: owner.id, keyId: id });
    } catch (error) {
      // Only now, since it compares with every key: on each one it would be quadratic.
      const old = known.find(same);
      if (!old) throw error;
      return old.value;
    }
  };

  const ids = new Set<string>();
  const keys = track.keys.map((key) => {
    if (ids.has(key.id)) throw refuse("has two keys with one id", key.id);
    ids.add(key.id);
    if (!Number.isFinite(key.t)) throw refuse("has a key whose time isn't a number", key.id);
    if (key.ease?.kind === "value" && blend !== "number") {
      throw refuse("can't take a value curve, which is for numbers only", key.id);
    }
    const value = stored(key);
    return value === key.value ? key : { ...key, value };
  });
  return { ...track, keys: keys.sort((a, b) => a.t - b.t) };
}

/** What the edits leave on each owner, everything checked. Edits of one owner apply in order. */
function planned(api: AnimationApi, state: ProjectState, edits: readonly KeyEdit[]) {
  const plans = new Map<string, OwnerPlan>();
  for (const { ownerId, tracks, statics } of edits) {
    const owner = requireOwner(api, state, ownerId);
    const plan = plans.get(ownerId) ?? {
      owner,
      animation: { ...owner.animation },
      statics: new Map(),
    };
    plans.set(ownerId, plan);
    for (const [path, track] of Object.entries(tracks)) {
      if (track?.keys.length) plan.animation[path] = checkedTrack(api, owner, path, track);
      else delete plan.animation[path];
    }
    for (const [path, value] of Object.entries(statics ?? {})) {
      const field = api.field(owner, path);
      // An old key may be past the range: a number comes into it as playing brings it.
      const kept = field && typeof value === "number" ? inRange(field, value) : value;
      if (field) plan.statics.set(path, { field, value: kept });
      // Keys whose field is gone can still be deleted: their value has nowhere to stay.
      else if (!trackAt(owner, path)) requireField(api, owner, path);
    }
  }
  return [...plans.values()].map((plan) => {
    const paths = Object.keys({ ...plan.owner.animation, ...plan.animation });
    const changed = paths.filter(
      (path) => !deepEqual(trackAt(plan.owner, path), plan.animation[path]),
    );
    // Built now: `afterWrite` needs them as they were, not from the store after the write.
    for (const path of changed) api.field(plan.owner, path);
    return { ...plan, changed };
  });
}

/**
 * Writes the edits in one `ctx.mutate`, then makes the static values and runs each owner's
 * `afterWrite`, all inside the calling command (one undo step). Everything is checked before
 * anything is written. What is unchanged isn't written.
 */
export async function writeKeys(
  api: AnimationApi,
  ctx: CommandContext,
  edits: readonly KeyEdit[],
): Promise<void> {
  const { store } = ctx.require(projectRef);
  const plans = planned(api, store.getState(), edits);
  const written = plans.filter(({ changed }) => changed.length > 0);
  if (written.length > 0) {
    ctx.mutate(store, (draft) => {
      for (const { owner, animation } of written) {
        owner.write(draft, Object.keys(animation).length > 0 ? animation : undefined);
      }
    });
  }
  // What runs below may delete an owner, even one of these.
  const exists = ({ id }: KeyOwner) => api.owner(store.getState(), id) !== undefined;
  const depth = (path: string) => path.split(".").length;
  for (const { owner, animation, statics } of plans) {
    // A whole value first, then what is inside it, as playing applies them.
    const ordered = [...statics].sort(([a], [b]) => depth(a) - depth(b));
    for (const [path, { field, value }] of ordered) {
      if (!Object.hasOwn(animation, path) && exists(owner)) {
        await field.commitStatic(ctx, owner.id, value);
      }
    }
  }
  for (const { owner, changed } of written) {
    if (exists(owner)) await owner.afterWrite?.(ctx, changed);
  }
}
