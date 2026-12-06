import { Button } from "@/ui";
import { formatBytes } from "../logic/bytes";
import type { PreviousFolder } from "../storage.types";

/** Folders files were moved away from, with Clear and Forget. */
export function PreviousFolders({
  folders,
  busy,
  onClear,
  onForget,
}: {
  folders: PreviousFolder[];
  busy: boolean;
  onClear: (folder: string) => void;
  onForget: (folder: string) => void;
}) {
  if (folders.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 py-3">
      <div className="font-hand text-base font-bold">Previous folders</div>
      {folders.map((f) => (
        <div key={f.folder} className="flex items-center gap-3">
          <span className="min-w-0 flex-1 truncate text-sm" title={f.folder}>
            {f.folder}
          </span>
          <span className="text-sm text-muted-foreground">
            {f.bytes === null ? "Not found" : formatBytes(f.bytes)}
          </span>
          {f.bytes !== null && (
            <Button size="sm" disabled={busy} onClick={() => onClear(f.folder)}>
              Clear
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={() => onForget(f.folder)}>
            Forget
          </Button>
        </div>
      ))}
    </div>
  );
}
