import { defineModule } from "@/core";
import { sharedGroups } from "@/modules/element";
import { previewOverlays } from "@/modules/preview";
import { spaceConfig } from "./space.config";
import { spaceGroup } from "./space.group";
import { spaceRef } from "./space.ref";
import { TurnOverlay } from "./ui";

/**
 * Clips as cards in 3D: the `space` shared group (Turn, Tilt, Depth), edited with
 * `element.setProps` and keyed like any other field, and the turn handle on the canvas.
 */
export const spaceModule = defineModule({
  ref: spaceRef,
  name: "3D",
  tier: "feature",
  requires: ["project", "element", "preview", "timeline", "inspector", "transform"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(sharedGroups, spaceGroup);
    contribute(previewOverlays, { id: spaceConfig.handle.id, component: TurnOverlay });
    return { api: {} };
  },
});
