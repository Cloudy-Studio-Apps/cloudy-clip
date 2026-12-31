import { beforeEach, expect, it } from "vitest";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { animationModule } from "@/modules/animation";
import { compositionModule } from "@/modules/composition";
import { elementModule } from "@/modules/element";
import { createFakeFontsModule } from "@/modules/fonts";
import { inspectorModule } from "@/modules/inspector";
import { junctionModule } from "@/modules/junction";
import { createFakeMediaModule } from "@/modules/media";
import { previewModule } from "@/modules/preview";
import { createProjectModule, projectRef, seedProject, type Clip } from "@/modules/project";
import { textModule } from "@/modules/text";
import { splitAt, timelineModule } from "@/modules/timeline";
import { transformModule } from "@/modules/transform";
import { addAnimation } from "./kinetic.commands";
import { kineticModule } from "./kinetic.module";

const S = 1_000_000;

/** The commands use nothing of these, and the real ones need the whole editor. */
const stub = (id: string) =>
  defineModule({
    ref: defineModuleRef<object>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api: {} }),
  });

let kernel: Kernel;
const doc = () => kernel.modules.require(projectRef).store.getState();

const textClip = (id: string, start: number): Clip => ({
  id,
  trackId: "v1",
  kind: "text",
  start,
  sourceIn: 0,
  duration: 4 * S,
  props: { text: `Words ${id}` },
});

beforeEach(async () => {
  kernel = await createKernel();
  const state = seedProject();
  state.clips.a = textClip("a", 0);
  state.clips.b = textClip("b", 4 * S);
  state.tracks.v1!.clipIds.push("a", "b");
  await kernel.modules.loadAll([
    createProjectModule(state),
    animationModule,
    elementModule,
    junctionModule,
    createFakeMediaModule({}),
    createFakeFontsModule({ families: [] }),
    previewModule,
    timelineModule,
    compositionModule,
    inspectorModule,
    transformModule,
    textModule,
    stub("keyframe"),
    stub("motion"),
    kineticModule,
  ]);
});

it("adds to two clips in one undo step, and a refused add changes nothing", async () => {
  const before = doc();
  const clipIds = ["a", "b"];
  const refused = await kernel.bus.run(addAnimation, { clipIds, preset: "fade", when: "loop" });
  expect(refused).toMatchObject({ ok: false, error: { code: "kinetic.wrong_when" } });
  expect(doc()).toBe(before);

  const added = await kernel.bus.run(addAnimation, { clipIds, preset: "fade", when: "start" });
  expect(added.ok).toBe(true);
  expect(clipIds.map((id) => doc().clips[id]!.props.animations)).toMatchObject([
    [{ preset: "fade" }],
    [{ preset: "fade" }],
  ]);
  kernel.history.undo();
  expect(doc()).toEqual(before);
  expect(kernel.history.undo()).toBeFalsy();
});

it("splitting a text without animations leaves its stored values as they were", async () => {
  const { props } = doc().clips.a!;
  const split = await kernel.bus.run(splitAt, { at: S, clipIds: ["a"] });
  if (!split.ok) throw new Error(split.error.message);
  expect(doc().clips.a!.props).toEqual(props);
  expect(doc().clips[split.value.created[0]!]!.props).toEqual(props);
});
