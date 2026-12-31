import { useEffect, useMemo } from "react";
import { useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { projectRef, type ClipId } from "@/modules/project";
import type { ClipsLive, ClipsLiveDeps } from "../inspector.types";
import { createPropsLive } from "../logic/live";

/**
 * Live editing of several clips at once, for a command of their own: a slider draws on every one of
 * them and sends one command on release. A live edit belongs to what it began on (`about`): once that
 * is another on one of the clips, or gone, it is dropped and never sent. Unmounting drops it too.
 * `about`, `shown` and `commit` must be stable.
 */
export function useClipsLive<Change extends object>({
  clips,
  about,
  shown,
  commit,
}: ClipsLiveDeps<Change>): ClipsLive<Change> {
  const project = useModule(projectRef).store;
  const preview = useModule(previewRef);
  const key = JSON.stringify(
    clips.flatMap((clip) => {
      const own = about(clip);
      return own === undefined ? [] : [[clip.id, own]];
    }),
  );

  const edit = useMemo(() => {
    const begun = JSON.parse(key) as [ClipId, string][];
    const clipIds = begun.map(([id]) => id);
    const isSame = () => {
      const { clips: now } = project.getState();
      return begun.every(([id, own]) => now[id] !== undefined && about(now[id]) === own);
    };
    const set = (change: Change) => commit(clipIds, change);
    const drawn = (id: ClipId, change: Change) => {
      try {
        return shown(id, change);
      } catch {
        // What it can't be is told on the release, by the command.
        return null;
      }
    };
    const live = createPropsLive({
      preview(change) {
        const held = change !== null && isSame();
        for (const id of clipIds) {
          preview.previewProps(id, held ? drawn(id, change as Change) : null);
        }
      },
      // The clips can differ: the command itself leaves out those that stay the same.
      read: () => (begun.length > 0 && isSame() ? {} : null),
      commit: (change) => set(change as Change),
    });
    return { key, live, set: (change: Change) => void set(change) };
  }, [about, commit, key, preview, project, shown]);

  useEffect(() => () => edit.live.dispose(), [edit]);
  return edit;
}
