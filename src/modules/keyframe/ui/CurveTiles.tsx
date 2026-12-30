import { useRef, type ReactNode } from "react";
import { ContextMenu, Popover } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { ListedCurve } from "../keyframe.types";
import { CurveName } from "./CurveName";
import { useCurves } from "./curves.hook";
import { EaseThumb } from "./EaseThumb";
import { usePickedCurve } from "./picked.curve.hook";
import { PictureButton } from "./PictureButton";
import { useKeyActions } from "./key.actions.hook";
import { useSavedMenu } from "./saved.menu.hook";

interface CurveProps {
  curve: ListedCurve;
  look?: "tile" | "strip";
}

function CurvePicture({ curve: { id, label, ease, hint, source }, look }: CurveProps) {
  const actions = useKeyActions();
  const { segments, preset } = usePickedCurve();
  return (
    <PictureButton
      look={look}
      label={label}
      title={hint ?? label}
      on={preset === id}
      disabled={segments.length === 0}
      reachable={source === "saved"}
      onPress={() => actions.ease(id)}
    >
      <EaseThumb ease={ease} />
    </PictureButton>
  );
}

/** A saved curve's picture, with Rename and Delete on a right click. */
function SavedPicture({ curve, look }: CurveProps) {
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
          <CurvePicture curve={curve} look={look} />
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
  tile: "col-span-full mt-1 border-t border-dashed border-border-strong pt-1",
  strip: "mx-1 shrink-0 self-stretch border-l border-border-strong pl-2 content-center",
};

/**
 * Every curve as a picture, the one the picked segments share on: a press gives it to them. All off with
 * no segment picked. The saved ones come last, after **Saved:**; `children` go just before them.
 */
export function CurveButtons({
  look = "tile",
  children,
}: {
  look?: "tile" | "strip";
  children?: ReactNode;
}) {
  const list = useCurves();
  const saved = list.filter(({ source }) => source === "saved");
  return (
    <>
      {list
        .filter(({ source }) => source !== "saved")
        .map((curve) => (
          <CurvePicture key={curve.id} curve={curve} look={look} />
        ))}
      {children}
      {saved.length > 0 && (
        <span className={`font-hand text-sm font-bold text-muted-foreground ${SAVED[look]}`}>
          Saved:
        </span>
      )}
      {saved.map((curve) => (
        <SavedPicture key={curve.id} curve={curve} look={look} />
      ))}
    </>
  );
}

/** The curves to pick from in a menu or a popover, in rows. It follows the selection while it is open. */
export function CurveTiles() {
  return (
    <div
      className="grid gap-1 p-1"
      style={{ gridTemplateColumns: `repeat(${keyframeConfig.tiles.curveColumns}, 1fr)` }}
    >
      <CurveButtons />
    </div>
  );
}
