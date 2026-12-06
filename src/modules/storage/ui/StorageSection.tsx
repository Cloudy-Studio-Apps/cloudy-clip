import { useEffect, useState } from "react";
import { notify, toAppError } from "@/core";
import {
  clearKind,
  clearPlace,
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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getStorage().then(setReport, (e: unknown) => {
      setFailed(true);
      notify("error", toAppError(e).message);
    });
  }, []);

  /** Runs one action and shows the report it returns. */
  const run = async (action: () => Promise<StorageReport | null>) => {
    setBusy(true);
    try {
      const next = await action();
      if (next) setReport(next);
    } catch (error) {
      notify("error", toAppError(error).message);
    } finally {
      setBusy(false);
    }
  };

  const change = (place: Place, current: string) =>
    run(async () => {
      const picked = await pickFolder(current);
      return picked ? setFolder(place, picked) : null;
    });

  if (!report) {
    return failed ? (
      <div className="text-sm text-muted-foreground">Couldn't read storage.</div>
    ) : null;
  }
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
              void (id ? run(() => clearKind(id)) : run(() => clearPlace(info.place)))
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
