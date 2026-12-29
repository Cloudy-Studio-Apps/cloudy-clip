import { LOCAL_ACTOR, type Keybinding, type ModuleContext, type TimelineScopeName } from "@/core";
import { previewRef, seek } from "@/modules/preview";
import { projectRef, stepFrames } from "@/modules/project";
import { timelineConfig } from "./timeline.config";

/**
 * The arrow keys: the playhead steps by frames of the open composition, further with Shift. Nothing
 * on a page with no timeline (`scope` is null).
 */
export function stepKeys(ctx: ModuleContext, scope: () => TimelineScopeName | null): Keybinding[] {
  const { store, view } = ctx.require(projectRef);
  const step = (by: number) => () => {
    const open = view.openFor(LOCAL_ACTOR);
    const composition = open === null ? undefined : store.getState().compositions[open];
    if (!composition || scope() === null) return null;
    const time = ctx.require(previewRef).playback.getTime();
    return { command: seek.id, input: { time: stepFrames(time, by, composition.format.fps) } };
  };
  const { frames, shiftFrames } = timelineConfig.step;
  const key = (id: string, name: string, by: number, shift: boolean): Keybinding => ({
    id,
    key: name,
    shift,
    repeats: true,
    resolve: step(by),
  });
  return [
    key("timeline.step-back", "arrowleft", -frames, false),
    key("timeline.step-forward", "arrowright", frames, false),
    key("timeline.step-back-far", "arrowleft", -shiftFrames, true),
    key("timeline.step-forward-far", "arrowright", shiftFrames, true),
  ];
}
