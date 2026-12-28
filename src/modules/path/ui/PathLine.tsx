import { clipPlacement, projectRef, type MotionPath, type ProjectFormat } from "@/modules/project";
import { useModule } from "@/core";
import {
  pressBox,
  pressPicture,
  toFramePoint,
  topmostAt,
  useVisibleLayers,
} from "@/modules/transform";
import { pathConfig } from "../path.config";
import { FrameSvg } from "./FrameSvg";

interface PathLineProps {
  path: MotionPath;
  /** SVG path data of its line. */
  d: string;
  isSelected: boolean;
  format: ProjectFormat;
  /** A press that is the line's own. */
  onGrab(event: React.PointerEvent): void;
  onDoubleClick(event: React.MouseEvent): void;
}

/**
 * The wide unseen band along the shown path that takes its presses. Unless the path is selected, it leaves
 * a press to the selected clip's box, or to the picture there when that clip follows the path too; any
 * other picture (a background) is no reason to.
 */
export function PathLine({ path, d, isSelected, format, onGrab, onDoubleClick }: PathLineProps) {
  const project = useModule(projectRef).store;
  // Follows every frame, so it is read here and not in the whole overlay.
  const layers = useVisibleLayers();

  const isOverFollower = (e: React.PointerEvent<SVGPathElement>) => {
    const at = toFramePoint(e.currentTarget.ownerSVGElement!, format, e.clientX, e.clientY);
    const pickable = layers.filter((layer) => !layer.matte);
    const top = topmostAt(
      pickable.map(({ source, transform, fit }) => clipPlacement(format, source, transform, fit)),
      at,
    );
    const clip = project.getState().clips[pickable[top]?.clipId ?? ""];
    return clip?.follow?.pathId === path.id;
  };
  const press = (e: React.PointerEvent<SVGPathElement>) => {
    const isLeft =
      e.button === 0 &&
      !isSelected &&
      (pressBox(e.nativeEvent) || (isOverFollower(e) && pressPicture(e.nativeEvent)));
    if (!isLeft) return onGrab(e);
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <FrameSvg format={format}>
      <path
        data-path-line
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={pathConfig.line.hitWidth}
        vectorEffect="non-scaling-stroke"
        className="cursor-move"
        style={{ pointerEvents: "stroke" }}
        onPointerDown={press}
        onDoubleClick={onDoubleClick}
      >
        <title>Drag to move the path, double-click to add a point</title>
      </path>
    </FrameSvg>
  );
}
