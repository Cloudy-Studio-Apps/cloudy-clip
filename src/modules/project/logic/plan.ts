import { isDraft } from "immer";
import { isPlainObject, type Micros } from "@/core";
import type { Clip, KeyTrack, TrackNode, TrackPlan } from "../project.types";
import { trackValue } from "./animate";

/** One plan per `animation` object, which is never changed in place (drafts are not kept). */
const plans = new WeakMap<Record<string, KeyTrack>, TrackPlan>();

const emptyNode = (): TrackNode => ({ children: new Map() });

/** A clip's tracks as a tree by path. A track without keys has no value, so it's left out. */
export function planOf(animation: Record<string, KeyTrack>): TrackPlan {
  const known = plans.get(animation);
  if (known) return known;
  const plan: TrackPlan = { shared: emptyNode(), props: emptyNode() };
  for (const [path, track] of Object.entries(animation)) {
    if (track.keys.length === 0) continue;
    let node = track.shared ? plan.shared : plan.props;
    for (const segment of path.split(".")) {
      let child = node.children.get(segment);
      if (!child) node.children.set(segment, (child = emptyNode()));
      node = child;
    }
    node.track = track;
  }
  // A draft changes in place and is revoked after `produce`, so no plan that holds one is kept.
  if (!isDraft(animation) && !Object.values(animation).some(isDraft)) plans.set(animation, plan);
  return plan;
}

/** `stored` as the tracks from `node` down make it at `t`: the whole value first, then what is inside it. */
function valueUnder(node: TrackNode, stored: unknown, t: Micros): unknown {
  const whole = node.track ? trackValue(node.track, t) : stored;
  if (node.children.size === 0) return whole;
  // Always a copy: the whole can be the object the project stores.
  const copy: Record<string, unknown> = isPlainObject(whole) ? { ...whole } : {};
  for (const [segment, child] of node.children) {
    const value = valueUnder(child, copy[segment], t);
    // Assigning `__proto__` would change the copy's prototype instead of adding a member.
    if (segment === "__proto__") {
      Object.defineProperty(copy, segment, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    } else copy[segment] = value;
  }
  return copy;
}

/** The clip with every value of the plan at content time `t`, or the clip itself when it has none. */
export function applyPlan(clip: Clip, { shared, props }: TrackPlan, t: Micros): Clip {
  if (shared.children.size === 0 && props.children.size === 0) return clip;
  return {
    ...(valueUnder(shared, clip, t) as Clip),
    props: valueUnder(props, clip.props, t) as Clip["props"],
  };
}
