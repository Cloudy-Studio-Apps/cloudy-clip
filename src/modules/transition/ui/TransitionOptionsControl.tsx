import { useMemo } from "react";
import { useModule } from "@/core";
import { OptionFields, type FieldControlProps, type PropsLive } from "@/modules/inspector";
import { useOpenFormat } from "@/modules/project";
import { transitionRef } from "../transition.ref";

/**
 * The `transition-options` control: the chosen preset's own options. A change is sent as the whole
 * `options` object through the `live` the inspector gave.
 */
export function TransitionOptionsControl({
  clip,
  value,
  values,
  disabled,
  live,
}: FieldControlProps) {
  const transitions = useModule(transitionRef);
  const format = useOpenFormat();
  const preset = transitions.find(String(values.preset ?? ""));
  const stored = useMemo(
    () => (value && typeof value === "object" ? (value as Record<string, unknown>) : {}),
    [value],
  );
  const defaults = useMemo(() => preset?.defaults(format) ?? {}, [preset, format]);
  const optionsLive = useMemo<PropsLive>(
    () => ({
      input: (options) => live.input({ options }),
      commit: (options) => live.commit({ options }),
      cancel: () => live.cancel(),
    }),
    [live],
  );
  if (!preset) return null;
  return (
    <OptionFields
      subject={clip}
      properties={preset.properties}
      stored={stored}
      defaults={defaults}
      live={optionsLive}
      disabled={disabled}
    />
  );
}
