import { useStore } from "zustand";
import { useModule } from "@/core";
import { inspectorRef } from "@/modules/inspector";
import { isInSpace, isJoined, projectRef, withPartners } from "@/modules/project";
import { selectionSubject, timelineRef } from "@/modules/timeline";
import { withoutHeld } from "../logic/held";
import { leavesTrail } from "../logic/trail";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import { PartTrail } from "./PartTrail";

/**
 * Over the preview frame, while the Animation tab is open on one clip and an In or Out that moves it: the way
 * it comes or goes (`PartTrail`). DOM only, so it is never in a capture, a thumbnail or an export.
 */
export function MotionTrail() {
  const project = useModule(projectRef).store;
  const { view: inspector } = useModule(inspectorRef);
  const { supported, view } = useModule(motionRef);
  const selection = useStore(useModule(timelineRef).view, (s) => s.selection);
  const part = useStore(view, (s) => s.part);
  const subject = useStore(project.api, (s) => s.clips[selectionSubject(s, selection) ?? ""]);
  const isOpen = useStore(
    inspector.store,
    (s) => subject !== undefined && s.tabs[subject.kind] === motionConfig.tab,
  );
  // Of a linked picture and sound, the picture, whichever was clicked.
  const clip = useStore(project.api, (s) =>
    subject && isOpen
      ? withPartners(s, [subject.id])
          .flatMap((id) => s.clips[id] ?? [])
          .find((one) => supported(s, one))
      : undefined,
  );
  const joined = useStore(
    project.api,
    (s) => clip !== undefined && part !== "loop" && isJoined(s, clip, part),
  );
  const block = clip && withoutHeld(clip).motion?.[part];
  // A transition that plays instead leaves nothing to show, and the steps are flat: none for a card in space.
  if (!clip || !block || part === "loop" || joined || isInSpace(clip) || !leavesTrail(block))
    return null;
  return <PartTrail key={`${clip.id} ${part}`} clip={clip} edge={part} />;
}
