/** A kernel with the motion module and clips to move, for its tests. */
import { Film } from "lucide-react";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { animationModule } from "@/modules/animation";
import { defineElement, elementModule, elements, prop, sharedGroups } from "@/modules/element";
import { createProjectModule, presetEase, seedProject, type Clip } from "@/modules/project";
import { spaceGroup } from "@/modules/space";
import { compositeGroup, transformGroup } from "@/modules/transform";
import { motionModule } from "./motion.module";

const S = 1_000_000;

const element = (kind: string, supports: Record<string, true>) =>
  defineElement({
    kind,
    name: kind,
    source: "none",
    tracks: ["video"],
    supports,
    properties: { glow: prop.number() },
    defaults: () => ({ glow: 0 }),
    // A size, for what grows from a point of it.
    picture: { fit: "none", size: () => ({ width: 400, height: 200 }) },
    display: () => ({ icon: Film, color: "clip-video", label: kind, body: "none" }),
  });

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("motion-test-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["element"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(
      elements,
      element("test.picture", { transform: true, composite: true, space: true }),
      element("test.flat", { transform: true, composite: true }),
      element("test.bare", {}),
    );
    contribute(sharedGroups, transformGroup, compositeGroup, spaceGroup);
    return { api: {} };
  },
});

/** What the commands don't use of a module: the real ones need the whole editor. */
const stub = (id: string, api: object = {}) =>
  defineModule({
    ref: defineModuleRef<object>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api }),
  });

/** A clip of four seconds. */
export const testClip = (
  id: string,
  trackId: string,
  start: number,
  more: Partial<Clip> = {},
): Clip => ({
  id,
  trackId,
  kind: "test.picture",
  start,
  sourceIn: 0,
  duration: 4 * S,
  props: {},
  ...more,
});

/** Clips `a` and `c` one after the other, `b` over them, one that can't be moved and a sound. */
export async function createMotionKernel(): Promise<Kernel> {
  const kernel = await createKernel();
  const track = { name: "", muted: false, hidden: false };
  await kernel.modules.loadAll([
    createProjectModule(
      seedProject({
        tracks: {
          v2: { ...track, id: "v2", kind: "video", clipIds: ["b"] },
          v1: { ...track, id: "v1", kind: "video", clipIds: ["a", "c", "bare"] },
          a1: { ...track, id: "a1", kind: "audio", clipIds: ["sound"] },
        },
        clips: {
          a: testClip("a", "v1", 0),
          b: testClip("b", "v2", 0),
          c: testClip("c", "v1", 4 * S),
          bare: testClip("bare", "v1", 8 * S, { kind: "test.bare" }),
          sound: testClip("sound", "a1", 0),
        },
      }),
    ),
    animationModule,
    elementModule,
    fixtures,
    stub("keyframe", { curves: { ease: presetEase } }),
    ...["fonts", "media", "preview", "timeline", "inspector", "transform", "transition"].map((id) =>
      stub(id),
    ),
    motionModule,
  ]);
  return kernel;
}
