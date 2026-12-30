import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { EASE_PRESETS } from "@/modules/project";
import { Popover } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { PanelActions } from "../keyframe.actions.types";
import type { TagHandle } from "../keyframe.grips.types";
import { tagPlace } from "../logic/tag";
import { CurveTiles } from "./CurveTiles";
import { focusFirst } from "./focus";
import { SPOT_GRIPS } from "./grips";
import { usePickedCurve } from "./picked.curve.hook";

/**
 * Only the buttons take a press, and not while the graph has something of its own under the pointer
 * (`useCurveHover`).
 */
const BUTTON =
  "pointer-events-auto flex cursor-pointer items-center gap-1 rounded-sm border px-2 font-hand text-sm font-bold leading-none text-foreground [[data-grip-over]_&]:pointer-events-none [&_svg]:size-3";

interface CurveTagProps {
  ref: Ref<TagHandle>;
  actions: Pick<PanelActions, "addPoint">;
}

/**
 * The curve of the picked part, by name, on its line: a press opens the curves as pictures. Beside it,
 * + Point adds a key in the middle. Only for one picked part. The graph moves it as it draws
 * (`tagPlace`), so it renders only when the selection or the curve's name changes.
 */
export function CurveTag({ ref, actions }: CurveTagProps) {
  const { segments, preset } = usePickedCurve();
  const segment = segments.length === 1 ? segments[0] : undefined;
  const box = useRef<HTMLDivElement>(null);
  // Read once for each name: reading it at every draw would lay out the page again.
  const width = useRef(0);
  useLayoutEffect(() => {
    width.current = box.current?.offsetWidth ?? 0;
  }, [segment, preset]);

  useImperativeHandle(
    ref,
    () => ({
      place(scene) {
        const element = box.current;
        if (!element) return;
        const at = scene && segment && tagPlace(scene, segment, width.current, SPOT_GRIPS);
        element.style.visibility = at ? "visible" : "hidden";
        if (at) element.style.transform = `translate(${at.x}px, ${at.y}px)`;
      },
    }),
    [segment],
  );

  if (!segment) return null;
  const name = EASE_PRESETS.find(({ id }) => id === preset)?.label ?? "Custom";
  return (
    <div
      ref={box}
      className="absolute left-0 top-0 flex items-stretch gap-1 whitespace-nowrap"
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
