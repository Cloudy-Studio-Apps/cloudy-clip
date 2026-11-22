import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { notify, useModule } from "@/core";
import { Button, SegmentedControl } from "@/ui";
import { automaskRef } from "../automask.ref";
import type { DeviceInfo } from "../automask.types";

const DEVICES = [
  { value: "auto", label: "Auto" },
  { value: "gpu", label: "GPU" },
  { value: "cpu", label: "CPU" },
] as const;
const QUALITIES = [
  { value: "faster", label: "Faster" },
  { value: "better", label: "Better" },
] as const;
/** What a 10-second 1080p clip takes here, measured on the build machine. */
const ESTIMATE = { faster: "2 minutes", better: "11 minutes" } as const;

const formatSize = (bytes: number) =>
  bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${(bytes / 1e6).toFixed(1)} MB`;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 border-b border-border py-3 last:border-0">
      <div className="font-hand text-base font-bold">{label}</div>
      <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
    </div>
  );
}

/** The Auto mask section of Settings: where it runs, the default quality, the disk it uses, the models. */
export function AutoSettings() {
  const { settings, service } = useModule(automaskRef);
  const device = useStore(settings, (s) => s.device);
  const quality = useStore(settings, (s) => s.defaultQuality);
  const [info, setInfo] = useState<DeviceInfo | null>(null);
  const [bytes, setBytes] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    void service.deviceInfo().then(setInfo, () => undefined);
    void service.storage().then(setBytes, () => undefined);
  }, [service]);

  const chooseDevice = (value: (typeof DEVICES)[number]["value"]) => {
    if (value === "gpu" && info && !info.gpu) return; // the kit has no per-option disabled
    service.setDevice(value).then(
      () => settings.setState({ device: value }),
      (error: unknown) => notify("error", error instanceof Error ? error.message : String(error)),
    );
  };
  const clear = () => {
    setConfirming(false);
    service.clear().then(
      () => setBytes(0),
      (error: unknown) => notify("error", error instanceof Error ? error.message : String(error)),
    );
  };

  return (
    <div className="flex flex-col">
      <Row label="Run on">
        <SegmentedControl
          label="Run on"
          value={device}
          onChange={chooseDevice}
          options={DEVICES.map((o) => ({
            ...o,
            ...(o.value === "gpu" && info && !info.gpu && { hint: info.gpuReason ?? undefined }),
          }))}
        />
        {info && !info.gpu && (
          <div className="text-sm text-muted-foreground">
            {info.gpuReason ?? "The GPU can't be used here."}
          </div>
        )}
        {info && (
          <div className="text-sm text-muted-foreground">
            This computer: <b>{info.gpu ? "GPU available" : "CPU"}</b> ({info.cores} cores).
          </div>
        )}
      </Row>
      <Row label="Default quality">
        <SegmentedControl
          label="Default quality"
          value={quality}
          onChange={(value) => settings.setState({ defaultQuality: value })}
          options={QUALITIES}
        />
        <div className="text-sm text-muted-foreground">
          What a new auto mask starts with; each mask can change it. On this computer a 10-second
          1080p clip takes about <b>{ESTIMATE[quality]}</b> ({ESTIMATE.faster} Faster,{" "}
          {ESTIMATE.better} Better).
        </div>
      </Row>
      <Row label="Tracked masks on disk">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-base">{bytes === null ? "…" : formatSize(bytes)}</span>
          {confirming ? (
            <>
              <span className="text-sm">
                Clear tracked masks? This can't be undone, they'll be tracked again.
              </span>
              <Button size="sm" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button size="sm" variant="primary" onClick={clear}>
                Clear
              </Button>
            </>
          ) : (
            <Button size="sm" disabled={!bytes} onClick={() => setConfirming(true)}>
              Clear
            </Button>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          Clearing keeps your masks and clicks. They track again in the background.
        </div>
      </Row>
      <Row label="Models">
        <div className="text-sm text-muted-foreground">
          SAM 2.1 small, included with the app · Apache 2.0 · Licenses: the license texts are in the
          app's resources/automask folder (LICENSE-SAM2, LICENSE-ONNXRUNTIME).
        </div>
      </Row>
    </div>
  );
}
