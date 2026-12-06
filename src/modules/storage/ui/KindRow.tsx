import { Button } from "@/ui";
import { formatBytes } from "../logic/bytes";
import type { KindUsage } from "../storage.types";

/** One kind: what it is, how much it takes, and Clear. */
export function KindRow({
  kind,
  busy,
  onClear,
}: {
  kind: KindUsage;
  busy: boolean;
  onClear: () => void;
}) {
  return (
    <div className="grid grid-cols-[7rem_1fr_auto_auto] items-center gap-3 py-1">
      <span className="text-sm">{kind.label}</span>
      <span className="text-2xs text-muted-foreground">{kind.description}</span>
      <span className="text-sm text-muted-foreground">
        {formatBytes(kind.bytes)}
        {kind.inUseBytes > 0 && ` (${formatBytes(kind.inUseBytes)} in use)`}
      </span>
      <span className="w-14 text-right">
        {kind.clearable && (
          <Button size="sm" disabled={busy} onClick={onClear}>
            Clear
          </Button>
        )}
      </span>
    </div>
  );
}
