import { useMemo, useRef } from "react";
import { usePoint } from "@/core";
import { propTypes } from "@/modules/element";
import { propertyControls } from "../inspector.points";
import type { OptionFieldsProps, PropsLive } from "../inspector.types";
import { optionFields } from "../logic/options";

/**
 * The values of a `PropertyTree` that aren't a clip's props (a preset's options), each drawn by the
 * inspector control its spec names. `live` gets the whole object every time (the stored values, the
 * changes input so far, this one), so it replaces the stored one wherever that lives.
 */
export function OptionFields({
  subject,
  properties,
  stored,
  defaults,
  live,
  disabled,
}: OptionFieldsProps) {
  const controls = usePoint(propertyControls);
  const types = usePoint(propTypes);
  const fields = useMemo(
    () => optionFields(properties, (name) => types.find((t) => t.name === name)),
    [properties, types],
  );
  const resolved = useMemo(() => ({ ...defaults, ...stored }), [defaults, stored]);
  // Changes input while dragging, so the commit still carries them.
  const pending = useRef<Record<string, unknown>>({});
  const optionsLive = useMemo<PropsLive>(
    () => ({
      input(patch) {
        pending.current = { ...pending.current, ...patch };
        live.input({ ...stored, ...pending.current });
      },
      commit(patch) {
        const input = pending.current;
        pending.current = {};
        live.commit({ ...stored, ...input, ...patch });
      },
      cancel() {
        pending.current = {};
        live.cancel();
      },
    }),
    [live, stored],
  );
  if (fields.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      {fields.map(({ name, spec, label, control }) => {
        const entry = controls.find((c) => c.id === control && c.for === "field");
        if (!entry || entry.for !== "field") return null;
        const Control = entry.component;
        return (
          <Control
            key={name}
            clip={subject}
            path={name}
            spec={spec}
            value={resolved[name]}
            values={resolved}
            label={label}
            disabled={disabled || spec.readOnly === true}
            live={optionsLive}
          />
        );
      })}
    </div>
  );
}
