import { useEffect } from "react";
import { useStore } from "zustand";
import { notify, useModule } from "@/core";
import { projectRef } from "@/modules/project";
import { automaskRef } from "../automask.ref";
import { ConvertDialog } from "./ConvertDialog";

/** Opens the Convert to path dialog for `ui.converting`, if the mask is still an auto mask whose tracking is done and current. */
export function ConvertHost() {
  const { ui, status } = useModule(automaskRef);
  const target = useStore(ui, (s) => s.converting);
  const project = useModule(projectRef).store;
  const clip = useStore(project.api, (s) => (target ? s.clips[target.clipId] : undefined));
  const mask = target ? clip?.masks?.[target.maskId] : undefined;
  const job = target ? status.getState().masks[`${target.clipId}/${target.maskId}`] : undefined;
  const matte = job?.state === "ready" ? job.lastMatte : undefined;
  const ready = !!clip && mask?.shape.kind === "auto" && !!matte;

  useEffect(() => {
    if (!target || ready) return;
    notify("info", "Track the mask and let it finish before converting it.");
    ui.setState({ converting: null });
  }, [target, ready, ui]);

  if (!target || !clip || !mask || !matte || !ready) return null;
  return (
    <ConvertDialog
      clip={clip}
      mask={mask}
      matte={matte}
      onClose={() => ui.setState({ converting: null })}
    />
  );
}
