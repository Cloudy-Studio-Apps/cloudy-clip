import { defineModule, notify } from "@/core";
import { settingsSections } from "@/modules/settings";
import { formatBytes } from "./logic/bytes";
import { storageRef } from "./storage.ref";
import { getStorage, onLow } from "./storage.service";
import { StorageSection } from "./ui";

const TITLES = { cache: "Cache", render: "Render files" } as const;

/** Storage: the Settings section for the cache and render folders, and the low-space notice. */
export const storageModule = defineModule({
  ref: storageRef,
  name: "Storage",
  tier: "feature",
  requires: ["settings"],
  async setup({ contribute, log, onDispose }) {
    contribute(settingsSections, {
      id: "storage.section",
      label: "Storage",
      order: 20,
      component: StorageSection,
    });
    // The notice can't open Settings: `notify` has no action, and core stays as it is.
    onDispose(
      await onLow(({ place, freeBytes, folder }) =>
        notify(
          "error",
          `Only ${formatBytes(freeBytes)} left on ${folder} (${TITLES[place]}). Clear space or move it in Settings → Storage.`,
        ),
      ),
    );
    try {
      for (const p of (await getStorage()).places) {
        if (p.fallback) {
          notify(
            "error",
            `${TITLES[p.place]} folder isn't available, so the default is used for now.`,
          );
        }
      }
    } catch (error) {
      log.warn("Couldn't read storage", error);
    }
    return {};
  },
});
