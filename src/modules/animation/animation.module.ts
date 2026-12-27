import { defineModule } from "@/core";
import { clipOwners } from "./animation.clip";
import { keyOwners } from "./animation.points";
import { animationRef } from "./animation.ref";
import { createAnimationApi } from "./animation.registry";

/** Who holds keys, what can be keyed, and the one way to write keys. No UI and no commands. */
export const animationModule = defineModule({
  ref: animationRef,
  name: "Animation",
  tier: "core",
  requires: ["project"],
  setup({ points, contribute, onDispose }) {
    contribute(keyOwners, clipOwners(points));
    const { api, dispose } = createAnimationApi(points);
    onDispose(dispose);
    return { api };
  },
});
