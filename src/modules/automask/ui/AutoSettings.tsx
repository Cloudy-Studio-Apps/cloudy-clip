import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { notify, useModule } from "@/core";
import { SegmentedControl } from "@/ui";
import { automaskRef } from "../automask.ref";
import { messageOf } from "../automask.steps";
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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 border-b border-border py-3 last:border-0">
      <div className="font-hand text-base font-bold">{label}</div>
      <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
    </div>
  );
}

/** The Auto mask section of Settings: where it runs, the default quality, the models. Its files on disk are in Settings → Storage. */
export function AutoSettings() {
  const { settings, service } = useModule(automaskRef);
  const device = useStore(settings, (s) => s.device);
  const quality = useStore(settings, (s) => s.defaultQuality);
  const [info, setInfo] = useState<DeviceInfo | "unknown" | null>(null);
  const known = info === "unknown" ? null : info;

  useEffect(() => {
    void service.deviceInfo().then(setInfo, () => setInfo("unknown"));
  }, [service]);

  const chooseDevice = (value: (typeof DEVICES)[number]["value"]) => {
    service.setDevice(value).then(
      () => settings.setState({ device: value }),
      (error: unknown) => notify("error", messageOf(error)),
    );
  };

  return (
    <div className="flex flex-col">
      <Row label="Run on">
        <SegmentedControl
          label="Run on"
          value={device}
          onChange={chooseDevice}
          options={DEVICES.map((o) => {
            if (o.value !== "gpu" || !known || known.gpu) return o;
            return { ...o, disabled: true, hint: known.gpuReason ?? undefined };
          })}
        />
        {known && !known.gpu && (
          <div className="text-sm text-muted-foreground">
            {known.gpuReason ?? "The GPU can't be used here."}
          </div>
        )}
        {info && (
          <div className="text-sm text-muted-foreground">
            This computer:{" "}
            {known ? (
              <>
                <b>{known.gpu ? "GPU available" : "CPU"}</b> ({known.cores} cores).
              </>
            ) : (
              <b>Unknown</b>
            )}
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
          1080p clip takes about {ESTIMATE.faster} with Faster and about {ESTIMATE.better} with
          Better.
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
