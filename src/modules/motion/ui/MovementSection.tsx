import { useMemo } from "react";
import { OptionFields, type PropsLive } from "@/modules/inspector";
import { useOpenFormat } from "@/modules/project";
import type { MotionSectionProps } from "../motion.tab.types";
import { growsOrTurns } from "../logic/subject";
import { OriginRow } from "./OriginRow";

/** The preset's own options, and the point it grows from. */
export function MovementSection({ subject, edit }: MotionSectionProps) {
  const { preset, lead, block, part, mixed } = subject;
  const { live } = edit;
  const format = useOpenFormat();
  const defaults = useMemo(() => preset?.defaults(format) ?? {}, [format, preset]);
  const optionsLive = useMemo<PropsLive>(
    () => ({
      input: (options) => live.input({ options }),
      commit: (options) => live.commit({ options }),
      cancel: live.cancel,
      reset: (names) =>
        live.commit({ options: Object.fromEntries(names.map((name) => [name, defaults[name]])) }),
    }),
    [defaults, live],
  );
  return (
    <>
      {preset && (
        <OptionFields
          // What a drag has input is of one clip, part and preset.
          key={`${lead.id}:${part}:${preset.id}`}
          subject={lead}
          properties={preset.properties}
          stored={block.options}
          defaults={defaults}
          live={optionsLive}
          disabled={false}
          mixed={(name) => mixed(({ options }) => options[name])}
        />
      )}
      {growsOrTurns(subject) && <OriginRow subject={subject} edit={edit} />}
    </>
  );
}
