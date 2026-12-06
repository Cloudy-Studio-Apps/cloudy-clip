import { RefreshCw, Spline, Wand2 } from "lucide-react";
import type { StoreApi } from "zustand/vanilla";
import { notify, type CommandBus } from "@/core";
import type { MaskRowAction } from "@/modules/mask";
import { trackAutoMask } from "./automask.commands";
import { AutoRowTag } from "./ui/AutoRowTag";
import type { AutomaskJobs, AutomaskUi } from "./automask.types";

/**
 * Tracks a mask over its range (widened to the clicks, as `automask.track` does) and makes sure it
 * runs: a failed or cancelled mask with the same inputs stays stopped until asked again.
 */
export async function trackAgain(
  bus: CommandBus,
  jobs: AutomaskJobs,
  clipId: string,
  maskId: string,
) {
  const result = await bus.run(trackAutoMask, { clipId, maskId });
  if (!result.ok) notify("error", result.error.message);
  else jobs.retry(clipId, maskId);
}

/** The auto mask's row menu entries (Edit clicks, Track again) and its state tag. */
export function createAutoRowAction(
  bus: CommandBus,
  ui: StoreApi<AutomaskUi>,
  jobs: AutomaskJobs,
): MaskRowAction {
  return {
    id: "automask.row",
    order: 10,
    applies: (mask) => mask.shape.kind === "auto",
    tag: AutoRowTag,
    items: (clipId, mask) => [
      {
        label: "Edit clicks",
        icon: Wand2,
        onSelect: () => ui.setState({ picking: { clipId, maskId: mask.id } }),
      },
      {
        label: "Track again",
        icon: RefreshCw,
        onSelect: () => void trackAgain(bus, jobs, clipId, mask.id),
      },
      {
        label: "Convert to path",
        icon: Spline,
        onSelect: () => ui.setState({ converting: { clipId, maskId: mask.id } }),
      },
    ],
  };
}
