import { Button } from "@/ui";
import { formatBytes } from "../logic/bytes";
import type { KindUsage, PlaceInfo } from "../storage.types";
import { KindRow } from "./KindRow";

const TITLES = { cache: "Cache", render: "Render files" } as const;

/** One place: its folder, free space, Change/Reset, its kinds and Clear all. */
export function PlaceBlock({
  info,
  kinds,
  busy,
  onChange,
  onReset,
  onClear,
}: {
  info: PlaceInfo;
  kinds: KindUsage[];
  busy: boolean;
  onChange: () => void;
  onReset: () => void;
  /** One kind id, or null for every clearable kind of the place. */
  onClear: (kind: string | null) => void;
}) {
  const clearable = kinds.some((k) => k.clearable);
  return (
    <div className="flex flex-col gap-1 border-b border-border py-3 last:border-0">
      <div className="flex items-center gap-2">
        <div className="font-hand text-base font-bold">{TITLES[info.place]}</div>
        <div className="ml-auto flex gap-2">
          <Button size="sm" disabled={busy} onClick={onChange}>
            Change…
          </Button>
          {info.chosen && (
            <Button size="sm" disabled={busy} onClick={onReset}>
              Reset
            </Button>
          )}
        </div>
      </div>
      <div className="truncate text-sm" title={info.folder}>
        {info.folder}
      </div>
      <div className="text-2xs text-muted-foreground">
        {info.fallback && info.chosen
          ? `Using the default: ${info.chosen} isn't available. `
          : info.isDefault
            ? "Default. "
            : ""}
        {formatBytes(info.freeBytes)} free of {formatBytes(info.totalBytes)}
      </div>
      <div className="mt-1 flex flex-col">
        {kinds.map((k) => (
          <KindRow key={k.id} kind={k} busy={busy} onClear={() => onClear(k.id)} />
        ))}
      </div>
      {clearable && (
        <div className="flex justify-end">
          <Button size="sm" disabled={busy} onClick={() => onClear(null)}>
            Clear all
          </Button>
        </div>
      )}
    </div>
  );
}
