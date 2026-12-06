import { useStore } from "zustand";
import { useModule } from "@/core";
import type { ClipMask } from "@/modules/project";
import { automaskRef } from "../automask.ref";
import { tagOf } from "../logic/status";
import { AutoTag } from "./AutoTag";

/** The state of an auto mask in its row of the Mask tab. */
export function AutoRowTag({ clipId, mask }: { clipId: string; mask: ClipMask }) {
  const { status } = useModule(automaskRef);
  const job = useStore(status, (s) => s.masks[`${clipId}/${mask.id}`]);
  return <AutoTag tag={tagOf(job)} />;
}
