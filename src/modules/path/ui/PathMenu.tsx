import { Check, Pencil, Trash2, Unlink } from "lucide-react";
import { useMemo } from "react";
import { useStore } from "zustand";
import { useKernel, useModule } from "@/core";
import { play, previewRef, seek } from "@/modules/preview";
import { clipTransform, followedClip, projectRef, useOpenComposition } from "@/modules/project";
import { IconButton, MenuList } from "@/ui";
import { followerOf } from "../logic/followers";
import { PATH_SHAPES } from "../logic/shapes";
import { createPath, removePaths } from "../path.commands";
import { pathConfig } from "../path.config";
import { attachPath, detachPath } from "../path.follow.commands";
import { pathRef } from "../path.ref";
import { PathThumb } from "./PathThumb";

const HEADING = "px-2 pb-0.5 pt-1.5 text-xs text-muted-foreground";
const ENTRY = "cursor-pointer rounded-xs text-sm hover:bg-hover";

/**
 * The ways to put one clip on a path: start from a shape, draw one, take one of the composition's, or
 * stop following. A shape or a path then plays from where the clip leaves. It knows nothing of where
 * it sits; `onClose` is called once something was chosen.
 */
export function PathMenu({ clipId, onClose }: { clipId: string; onClose(): void }) {
  const { bus } = useKernel();
  const { ui, selectBar } = useModule(pathRef);
  const { playback } = useModule(previewRef);
  const project = useModule(projectRef).store.api;
  const clips = useStore(project, (s) => s.clips);
  const paths = useStore(project, (s) => s.paths);
  const open = useOpenComposition()?.id;
  const current = clips[clipId]?.follow?.pathId;
  const listed = useMemo(() => {
    const followed = new Set(Object.values(clips).map((clip) => clip.follow?.pathId));
    return Object.values(paths ?? {})
      .filter((path) => path.compositionId === open)
      .map((path) => ({ path, free: !followed.has(path.id) }));
  }, [clips, paths, open]);

  const show = async () => {
    selectBar(clipId);
    const leaves = followerOf(project.getState(), clipId)?.leaves;
    if (leaves === undefined) return;
    await bus.run(seek, { time: Math.max(0, leaves) });
    await bus.run(play, {});
  };

  const startShape = async (shape: (typeof PATH_SHAPES)[number]["id"]) => {
    onClose();
    const state = project.getState();
    const clip = state.clips[clipId];
    if (!clip) return;
    const { x, y } = clipTransform(followedClip(clip, playback.getTime(), state.paths));
    const result = await bus.run(createPath, { shape, center: { x, y }, attach: [clipId] });
    if (result.ok) await show();
  };

  const follow = async (pathId: string) => {
    onClose();
    if (pathId === current) return;
    const result = await bus.run(attachPath, { clipIds: [clipId], pathId });
    if (result.ok) await show();
  };

  return (
    <div
      role="menu"
      aria-label="Move along a path"
      className="flex flex-col"
      style={{ width: pathConfig.menu.width }}
    >
      <div className={HEADING}>Start from a shape</div>
      <div className="grid grid-cols-5 gap-0.5">
        {PATH_SHAPES.map((shape) => (
          <button
            key={shape.id}
            type="button"
            role="menuitem"
            className={`${ENTRY} flex flex-col items-center gap-1 py-1.5`}
            onClick={() => void startShape(shape.id)}
          >
            <PathThumb points={shape.points} closed={shape.closed} />
            {shape.label}
          </button>
        ))}
      </div>
      <MenuList
        onClose={onClose}
        items={[
          {
            label: "Draw it yourself",
            icon: Pencil,
            onSelect: () => ui.setState({ drawing: { mode: "freehand", attach: [clipId] } }),
          },
        ]}
      />
      {listed.length > 0 && (
        <>
          <div className={HEADING}>Use one you have</div>
          <div className="overflow-y-auto" style={{ maxHeight: pathConfig.menu.listHeight }}>
            {listed.map(({ path, free }) => (
              <div key={path.id} className="flex items-center gap-1">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={path.id === current}
                  className={`${ENTRY} flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1 text-left`}
                  onClick={() => void follow(path.id)}
                >
                  <PathThumb points={path.points} closed={path.closed} />
                  <span className="min-w-0 flex-1 truncate">{path.name}</span>
                  {path.id === current && <Check aria-hidden className="size-3.5 shrink-0" />}
                </button>
                {free && (
                  <IconButton
                    label={`Delete ${path.name}`}
                    onClick={() => void bus.run(removePaths, { pathIds: [path.id] })}
                  >
                    <Trash2 />
                  </IconButton>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {current && (
        <MenuList
          onClose={onClose}
          items={[
            {
              label: "Stop following",
              icon: Unlink,
              onSelect: () =>
                void bus.run(detachPath, { clipIds: [clipId], at: playback.getTime() }),
            },
          ]}
        />
      )}
    </div>
  );
}
