import { useEffect, useState } from "react";
import { notify } from "@/core";
import {
  clearKind,
  clearPrevious,
  forgetPrevious,
  getStorage,
  pickFolder,
  setFolder,
} from "../storage.service";
import type { Place, StorageReport } from "../storage.types";
import { PlaceBlock } from "./PlaceBlock";
import { PreviousFolders } from "./PreviousFolders";

/** The Storage section of Settings: where cache and render files go, what they take, clearing. */
export function StorageSection() {
  const [report, setReport] = useState<StorageReport | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getStorage().then(setReport, (e: unknown) => notify("error", String(e)));
  }, []);

  /** Runs one action and shows the report it returns. */
  const run = async (action: () => Promise<StorageReport | null>) => {
    setBusy(true);
    try {
      const next = await action();
      if (next) setReport(next);
    } catch (error) {
      notify("error", String(error));
    } finally {
      setBusy(false);
    }
  };

  const change = (place: Place, current: string) =>
    run(async () => {
      const picked = await pickFolder(current);
      return picked ? setFolder(place, picked) : null;
    });

  // Clear all of a place goes kind by kind, so it never touches the other place.
  const clearPlace = (ids: string[]) =>
    run(async () => {
      let last: StorageReport | null = null;
      for (const id of ids) last = await clearKind(id);
      return last;
    });

  if (!report) return null;
  return (
    <div className="flex flex-col">
      {report.places.map((info) => {
        const kinds = report.kinds.filter((k) => k.place === info.place);
        return (
          <PlaceBlock
            key={info.place}
            info={info}
            kinds={kinds}
            busy={busy}
            onChange={() => void change(info.place, info.folder)}
            onReset={() => void run(() => setFolder(info.place, null))}
            onClear={(id) =>
              void (id
                ? run(() => clearKind(id))
                : clearPlace(kinds.filter((k) => k.clearable).map((k) => k.id)))
            }
          />
        );
      })}
      <PreviousFolders
        folders={report.previous}
        busy={busy}
        onClear={(f) => void run(() => clearPrevious(f))}
        onForget={(f) => void run(() => forgetPrevious(f))}
      />
    </div>
  );
}
