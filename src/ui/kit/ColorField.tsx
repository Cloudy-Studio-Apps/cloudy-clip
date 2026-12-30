import { useRef } from "react";
import { CHECKERBOARD } from "./kit.color";
import { ColorPicker } from "./ColorPicker";
import { Popover } from "./Popover";
import { NumberField } from "./NumberField";
import { HexInput } from "./HexInput";
import type { ColorChangeInfo } from "./kit.types";

interface ColorFieldProps {
  label: string;
  /** `#rrggbb`. */
  color: string;
  /** 0–1; shows the opacity % box and slider when given. */
  opacity?: number;
  onChange(color: string, opacity: number, info: ColorChangeInfo): void;
  recents?: readonly string[];
  swatches?: readonly string[];
  /** Shown dimmed; nothing can be changed. */
  disabled?: boolean;
  /** Leaves out the label, for a row that draws its own. */
  bare?: boolean;
}

/**
 * A labelled row: a swatch that opens the picker, the hex text and the opacity %. A picker closed
 * in the middle of a drag reports what the drag started from, with `done` and `dropped`.
 */
export function ColorField({
  label,
  color,
  opacity,
  onChange,
  recents,
  swatches,
  disabled,
  bare,
}: ColorFieldProps) {
  const alpha = opacity ?? 1;
  /** What the unfinished drag in the picker started from. */
  const dragFrom = useRef<{ color: string; alpha: number }>(null);
  const pick = (next: string, nextAlpha: number, info: ColorChangeInfo) => {
    dragFrom.current = info.done ? null : (dragFrom.current ?? { color, alpha });
    onChange(next, nextAlpha, info);
  };
  // Escape in the middle of a drag drops it.
  const toggle = (open: boolean) => {
    const from = dragFrom.current;
    dragFrom.current = null;
    if (!open && from) onChange(from.color, from.alpha, { done: true, dropped: true });
  };
  const shown = `${color}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0")}`;
  const swatchButton = (
    <button
      type="button"
      aria-label={`${label} color`}
      disabled={disabled}
      className="size-7 shrink-0 cursor-pointer rounded-sm border border-border disabled:cursor-default disabled:opacity-50"
      style={{ background: `linear-gradient(${shown}, ${shown}), ${CHECKERBOARD}` }}
    />
  );
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {!bare && <span className="w-[74px] shrink-0 text-base text-muted-foreground">{label}</span>}
      {disabled ? (
        swatchButton
      ) : (
        <Popover side="left" trigger={swatchButton} onOpenChange={toggle}>
          <ColorPicker
            color={color}
            opacity={opacity}
            onChange={pick}
            recents={recents}
            swatches={swatches}
          />
        </Popover>
      )}
      <HexInput
        value={color}
        onChange={(hex) => onChange(hex, alpha, { done: true })}
        className="w-20"
        disabled={disabled}
      />
      {opacity !== undefined && (
        <NumberField
          label={`${label} opacity`}
          value={Math.round(opacity * 100)}
          min={0}
          max={100}
          unit="%"
          onChange={(percent) => onChange(color, percent / 100, { done: true })}
          className="w-14"
          disabled={disabled}
        />
      )}
    </div>
  );
}
