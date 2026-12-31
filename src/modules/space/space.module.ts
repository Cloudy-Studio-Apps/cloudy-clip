import { defineModule } from "@/core";
import { sharedGroups } from "@/modules/element";
import { spaceGroup } from "./space.group";
import { spaceRef } from "./space.ref";

/**
 * Clips as cards in 3D: the `space` shared group (Turn, Tilt, Depth), edited with
 * `element.setProps` and keyed like any other field.
 */
export const spaceModule = defineModule({
  ref: spaceRef,
  name: "3D",
  tier: "feature",
  requires: ["project", "element", "transform"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(sharedGroups, spaceGroup);
    return { api: {} };
  },
});
