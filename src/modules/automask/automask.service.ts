import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type {
  AutomaskService,
  DeviceInfo,
  FrameMask,
  FrameScore,
  MatteFiles,
  Outline,
  TrackEvent,
} from "./automask.types";

/** Creates the service over the Tauri commands of `src-tauri/src/automask`. The one place `invoke` is used here. */
export function createAutomaskService(): AutomaskService {
  // The Convert dialog and the command ask for the same outlines in a row: the last is kept.
  let last: { key: string; found: Promise<Outline[]> } | undefined;
  return {
    deviceInfo: () => invoke<DeviceInfo>("automask_device_info"),
    setDevice: (device) => invoke("automask_set_device", { device }),
    frame: (id, atUs, quality, points, box) =>
      invoke<FrameMask>("automask_frame", { id, atUs, quality, points, box: box ?? null }),
    track(id, segment, quality, onFrame) {
      const channel = new Channel<TrackEvent>();
      channel.onmessage = onFrame;
      return invoke("automask_track", { id, segment, quality, onFrame: channel });
    },
    cancel: (name) => invoke("automask_cancel", { name }),
    scores: (id, segments) => invoke<FrameScore[]>("automask_scores", { id, segments }),
    rawFrame: (id, segment, atUs) => invoke<FrameMask>("automask_raw_frame", { id, segment, atUs }),
    makeMatte(id, name, segments, fromUs, toUs, refine, reversed, onProgress) {
      const channel = new Channel<number>();
      channel.onmessage = onProgress;
      return invoke<MatteFiles>("automask_make_matte", {
        id,
        name,
        segments,
        fromUs,
        toUs,
        refine,
        reversed,
        onProgress: channel,
      });
    },
    makeStill: (id, name, prompt, quality, refine) =>
      invoke<string>("automask_make_still", { id, name, prompt, quality, refine }),
    refineFrame: (id, segment, atUs, prompt, quality, refine) =>
      invoke<FrameMask>("automask_refine_frame", { id, segment, atUs, prompt, quality, refine }),
    outlines(id, matte, fromUs, toUs) {
      const key = `${id}/${matte}/${fromUs}/${toUs}`;
      if (last?.key !== key) {
        const found = invoke<Outline[]>("automask_outlines", { id, matte, fromUs, toUs });
        last = { key, found };
        found.catch(() => last?.found === found && (last = undefined));
      }
      return last.found;
    },
    forgetOutlines() {
      last = undefined;
    },
    storage: () => invoke<number>("automask_storage"),
    clear: () => invoke("automask_clear"),
    listenToNotices: (onNotice) =>
      listen<{ message: string }>("automask://notice", ({ payload }) => onNotice(payload.message)),
  };
}
