import type { StoreApi } from "zustand/vanilla";
import type { MediaApi } from "@/modules/media";
import type { MediaId, ProjectState } from "@/modules/project";
import type { AutomaskJobs, AutomaskUi } from "./automask.types";
import { wanted } from "./logic/segments";

/** How long the document and the probes stay still before the queue follows them, in ms. */
const SETTLE_MS = 300;

/** A file's revision once it's read (what names its results), else undefined: nothing is made yet. */
export function revisionOf(media: Pick<MediaApi, "getProbe">, id: MediaId): number | undefined {
  const probe = media.getProbe(id);
  return probe?.status === "ready" ? (probe.revision ?? 0) : undefined;
}

/**
 * Keeps the queue in step with the document: a moment after it, what's known of the files or the
 * mask being picked last changed, every auto mask's segments and matte are wanted (`wanted`), and
 * only those. Returns a stop function.
 */
export function followAutomask(
  project: Pick<StoreApi<ProjectState>, "getState" | "subscribe">,
  media: Pick<MediaApi, "probes" | "getProbe">,
  ui: StoreApi<AutomaskUi>,
  jobs: Pick<AutomaskJobs, "want">,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = () =>
    jobs.want(wanted(project.getState(), (id) => revisionOf(media, id), ui.getState().picking));
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(update, SETTLE_MS);
  };
  // Proxy progress writes the probes many times a second: only a file becoming read (or relinked)
  // changes what's wanted, and reacting to the rest would keep the debounce from ever firing.
  const filesOf = (state: ReturnType<MediaApi["probes"]["getState"]>) =>
    Object.entries(state.probes)
      .map(([id, probe]) => `${id}:${probe.status}:${probe.revision ?? 0}`)
      .join();
  const stops = [
    project.subscribe(later),
    media.probes.subscribe((next, before) => {
      if (next.probes !== before.probes && filesOf(next) !== filesOf(before)) later();
    }),
    ui.subscribe((next, before) => {
      if (next.picking !== before.picking) later();
    }),
  ];
  later();
  return () => {
    clearTimeout(timer);
    for (const stop of stops) stop();
  };
}
