import { ColorField } from "./ColorField";
import { GradientField } from "./GradientField";
import { colorOf, gradientFrom } from "./kit.gradient";
import { OpacityBox } from "./OpacityBox";
import { SegmentedControl } from "./SegmentedControl";
import type { ColorChangeInfo, PaintValue } from "./kit.types";

const KINDS = [
  { value: "color", label: "Color" },
  { value: "gradient", label: "Gradient" },
] as const;

interface PaintFieldProps {
  label: string;
  value: PaintValue;
  /** 0–1, of the whole paint (a gradient's stops have their own too); shows its box when given. */
  opacity?: number;
  onChange(value: PaintValue, opacity: number | undefined, info: ColorChangeInfo): void;
  recents?: readonly string[];
  swatches?: readonly string[];
  /** Shown dimmed; nothing can be changed. */
  disabled?: boolean;
}

/** A color or a gradient: a Color | Gradient switch over the editor of the one that is on. */
export function PaintField({
  label,
  value,
  opacity,
  onChange,
  recents,
  swatches,
  disabled,
}: PaintFieldProps) {
  const kind = typeof value === "string" ? "color" : "gradient";
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <SegmentedControl
        label={label}
        options={KINDS}
        value={kind}
        disabled={disabled}
        onChange={(next) => {
          if (next === kind) return;
          const color = colorOf(value);
          onChange(next === "color" ? color : gradientFrom(color), opacity, { done: true });
        }}
      />
      <div className="flex min-w-0">
        {typeof value === "string" ? (
          <ColorField
            bare
            label={label}
            color={value}
            opacity={opacity}
            recents={recents}
            swatches={swatches}
            disabled={disabled}
            onChange={(color, alpha, info) =>
              onChange(color, opacity === undefined ? undefined : alpha, info)
            }
          />
        ) : (
          <GradientField
            label={label}
            value={value}
            recents={recents}
            swatches={swatches}
            disabled={disabled}
            onChange={(next, info) => onChange(next, opacity, info)}
          />
        )}
      </div>
      {typeof value !== "string" && opacity !== undefined && (
        <OpacityBox
          prefix="Opacity"
          label={label}
          opacity={opacity}
          className="w-28"
          disabled={disabled}
          onChange={(alpha, info) => onChange(value, alpha, info)}
        />
      )}
    </div>
  );
}
