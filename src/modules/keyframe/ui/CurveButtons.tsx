import { useRef, type ReactNode } from "react";
import { ContextMenu, Popover } from "@/ui";
import type { ListedCurve } from "../keyframe.types";
import { CurveName } from "./CurveName";
import { EaseThumb } from "./EaseThumb";
import { PictureButton } from "./PictureButton";
import { useSavedMenu } from "./saved.menu.hook";

interface CurveProps {
  curve: ListedCurve;
  look: "tile" | "strip";
  on: boolean;
  disabled: boolean;
  onPress(): void;
}

function CurvePicture({
  curve: { label, ease, hint, source },
  look,
  on,
  disabled,
  onPress,
}: CurveProps) {
  return (
    <PictureButton
      look={look}
      label={label}
      title={hint ?? label}
      on={on}
      disabled={disabled}
      reachable={source === "saved"}
      onPress={onPress}
    >
      <EaseThumb ease={ease} />
    </PictureButton>
  );
}

/** A saved curve's picture, with Rename and Delete on a right click. */
function SavedPicture(props: CurveProps) {
  const { curve } = props;
  const { items, renaming, rename, close } = useSavedMenu(curve);
  const box = useRef<HTMLSpanElement>(null);
  const done = () => {
    close();
    box.current?.querySelector("button")?.focus();
  };
  return (
    <>
      <ContextMenu items={items}>
        <span ref={box} className="flex shrink-0 flex-col">
          <CurvePicture {...props} />
        </span>
      </ContextMenu>
      {renaming && (
        <Popover at={renaming} onOpenChange={(open) => !open && done()}>
          <CurveName
            title="Rename"
            ease={curve.ease}
            name={curve.label}
            onName={(name) => {
              rename(name);
              done();
            }}
          />
        </Popover>
      )}
    </>
  );
}

/** What sets the user's own curves apart: a line and a word, on a row of its own among tiles. */
const SAVED = {
  tile: "col-span-full basis-full mt-1 border-t border-dashed border-border-strong pt-1",
  strip: "mx-1 shrink-0 self-stretch border-l border-border-strong pl-2 content-center",
};

/**
 * Curves as pictures, `on` the id of the one that is marked: a press gives it to `onPick`. The saved
 * ones come last, after **Saved:**; `children` go just before them.
 */
export function CurveButtons({
  curves,
  on,
  disabled = false,
  onPick,
  look = "tile",
  children,
}: {
  curves: readonly ListedCurve[];
  on: string | null;
  disabled?: boolean;
  onPick(curve: ListedCurve): void;
  look?: "tile" | "strip";
  children?: ReactNode;
}) {
  const picture = (curve: ListedCurve) => ({
    curve,
    look,
    on: on === curve.id,
    disabled,
    onPress: () => onPick(curve),
  });
  const saved = curves.filter(({ source }) => source === "saved");
  return (
    <>
      {curves
        .filter(({ source }) => source !== "saved")
        .map((curve) => (
          <CurvePicture key={curve.id} {...picture(curve)} />
        ))}
      {children}
      {saved.length > 0 && (
        <span className={`font-hand text-sm font-bold text-muted-foreground ${SAVED[look]}`}>
          Saved:
        </span>
      )}
      {saved.map((curve) => (
        <SavedPicture key={curve.id} {...picture(curve)} />
      ))}
    </>
  );
}
