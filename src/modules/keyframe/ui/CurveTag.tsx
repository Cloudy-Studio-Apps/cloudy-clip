import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { kindOf } from "@/modules/project";
import { Popover } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { PanelActions } from "../keyframe.actions.types";
import type { NumbersHandle, ShowEdit, TagHandle } from "../keyframe.grips.types";
import { refId } from "../logic/picking";
import { tagPlace } from "../logic/tag";
import { CurveNumbers } from "./CurveNumbers";
import { CurveTiles } from "./CurveTiles";
import { useCurves } from "./curves.hook";
import { focusFirst } from "./focus";
import { SPOT_GRIPS } from "./grips";
import { usePickedCurve } from "./picked.curve.hook";

/**
 * Only what is in it takes a press, not the gaps, and not while the graph has something of its own under
 * the pointer (`useCurveHover`).
 */
const TAG =
  "absolute left-0 top-0 flex items-stretch gap-1 whitespace-nowrap [&>*]:pointer-events-auto [[data-grip-over]_&>*]:pointer-events-none";

const BUTTON =
  "flex cursor-pointer items-center gap-1 rounded-sm border px-2 font-hand text-sm font-bold leading-none text-foreground [&_svg]:size-3";

interface CurveTagProps {
  ref: Ref<TagHandle>;
  actions: Pick<PanelActions, "addPoint">;
  /** Begins to show edits on the graph, as a pulled grip does. */
  startPreview(): ShowEdit;
}

/**
 * The curve of the picked part, by name, on its line: a press opens the curves as pictures. Beside it, the
 * numbers of a curve with a knob, and + Point, which adds a key in the middle. Only for one picked part. The
 * graph moves it as it draws (`tagPlace`), so it renders only when the selection or the curve changes.
 */
export function CurveTag({ ref, actions, startPreview }: CurveTagProps) {
  const { segments, preset, ease } = usePickedCurve();
  const segment = segments.length === 1 ? segments[0] : undefined;
  const name = useCurves().find(({ id }) => id === preset)?.label ?? "Custom";
  const box = useRef<HTMLDivElement>(null);
  const numbers = useRef<NumbersHandle>(null);
  // Read once for each name, which says which numbers there are, and their boxes keep their width: reading
  // it at every draw would lay out the page again.
  const width = useRef(0);
  useLayoutEffect(() => {
    width.current = box.current?.offsetWidth ?? 0;
  }, [segment, name]);

  useImperativeHandle(
    ref,
    () => ({
      place(scene, edit) {
        const element = box.current;
        if (!element || !segment) return;
        if (edit) {
          // It stays under the pointer that drags a number, and beside the knob that is pulled.
          const shaped = edit.eases.get(refId(segment));
          if (shaped && numbers.current) numbers.current.show(shaped);
          else element.style.visibility = "hidden";
          return;
        }
        numbers.current?.show(undefined);
        const at = tagPlace(scene, segment, width.current, SPOT_GRIPS);
        element.style.visibility = at ? "visible" : "hidden";
        if (at) element.style.transform = `translate(${at.x}px, ${at.y}px)`;
      },
    }),
    [segment],
  );

  if (!segment) return null;
  return (
    <div
      ref={box}
      className={TAG}
      // Hidden until the next draw places it.
      style={{ height: keyframeConfig.graph.tag.height, visibility: "hidden" }}
    >
      <Popover
        trigger={
          <button
            type="button"
            title="Change how the value moves here"
            className={`${BUTTON} border-on bg-primary-soft`}
          >
            {name}
            <ChevronDown aria-hidden />
          </button>
        }
      >
        <div ref={focusFirst}>
          <CurveTiles />
        </div>
      </Popover>
      {ease && kindOf(ease).knob && (
        <CurveNumbers
          // Its boxes are of one part and one kind of curve.
          key={`${refId(segment)}|${ease.kind}`}
          ref={numbers}
          segment={segment}
          ease={ease}
          startPreview={startPreview}
        />
      )}
      <button
        type="button"
        title="Add a point here to move, or double-click the line"
        className={`${BUTTON} border-border-strong bg-muted hover:border-on`}
        onClick={() => actions.addPoint(segment)}
      >
        <Plus aria-hidden />
        Point
      </button>
    </div>
  );
}
