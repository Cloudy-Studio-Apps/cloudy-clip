import { defineSharedGroup } from "@/modules/element";
import { IDENTITY_SPACE, normalizeRotation } from "@/modules/project";
import { angleProp, offsetProp } from "@/modules/transform";
import { spaceConfig } from "./space.config";

const {
  order,
  depth: { slider, step },
} = spaceConfig;

/**
 * A card in 3D: Turn (positive brings the right edge closer) and Tilt (positive takes the top edge
 * away) in degrees, and Depth (positive is farther) in output px. Stored at `clip.space`; missing
 * means flat in the frame. Only for clips on video tracks.
 */
export const spaceGroup = defineSharedGroup({
  id: "space",
  key: "space",
  label: "3D",
  order,
  properties: {
    turn: {
      ...angleProp("Turn"),
      description: "Degrees. Positive brings the right edge closer.",
    },
    tilt: {
      ...angleProp("Tilt"),
      description: "Degrees. Positive takes the top edge away.",
    },
    depth: {
      ...offsetProp("Depth"),
      description: "Output pixels. Positive is farther.",
      control: "slider",
      ui: { min: -slider, max: slider, step },
    },
  },
  defaults: () => ({ ...IDENTITY_SPACE }),
  normalize: (value) => ({
    ...value,
    turn: normalizeRotation(Number(value.turn)),
    tilt: normalizeRotation(Number(value.tilt)),
  }),
  appliesTo: (_clip, track) => track.kind === "video",
  layout: { title: "3D", order, tab: "video", items: ["turn", "tilt", "depth"] },
});
