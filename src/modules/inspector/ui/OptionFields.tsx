import { Fragment, useMemo, useRef } from "react";
import { usePoint } from "@/core";
import { propTypes } from "@/modules/element";
import { propertyControls } from "../inspector.points";
import type { OptionFieldsProps, PropsLive } from "../inspector.types";
import { optionFields } from "../logic/options";
import { differs } from "../logic/reset";
import { ResetRow } from "./ResetRow";

/**
 * The values of a `PropertyTree` that aren't a clip's props (a preset's options), each drawn by the
 * inspector control its spec names. `live` gets the whole object every time (the stored values, the
 * changes input so far, this one), so it replaces the stored one wherever that lives. Its rows end with
 * a reset when `live` has one. Give it a `key` per subject: what a drag has input is kept in it.
 */
export function OptionFields({
  subject,
  properties,
  stored,
  defaults,
  live,
  disabled,
  mixed,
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
  const several = mixed !== undefined;
  const optionsLive = useMemo<PropsLive>(() => {
    const base = several ? {} : stored;
    return {
      input(patch) {
        pending.current = { ...pending.current, ...patch };
        live.input({ ...base, ...pending.current });
      },
      commit(patch) {
        const input = pending.current;
        pending.current = {};
        live.commit({ ...base, ...input, ...patch });
      },
      cancel() {
        pending.current = {};
        live.cancel();
      },
    };
  }, [live, several, stored]);
  if (fields.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      {fields.map(({ name, spec, label, control }) => {
        const entry = controls.find((c) => c.id === control && c.for === "field");
        if (!entry || entry.for !== "field") return null;
        const Control = entry.component;
        const off = disabled || spec.readOnly === true;
        const drawn = (
          <Control
            clip={subject}
            path={name}
            spec={spec}
            value={resolved[name]}
            values={resolved}
            label={label}
            disabled={off}
            live={optionsLive}
          />
        );
        if (!live.reset) return <Fragment key={name}>{drawn}</Fragment>;
        return (
          <ResetRow
            key={name}
            changed={differs([name], resolved, defaults)}
            mixed={mixed?.(name)}
            disabled={off}
            onReset={() => live.reset?.([name])}
          >
            {drawn}
          </ResetRow>
        );
      })}
    </div>
  );
}
