import type { MotionPath, ProjectFormat } from "@/modules/project";
import { cn } from "@/ui";
import { dotsData } from "../logic/dots";
import { pathConfig } from "../path.config";
import { FrameSvg } from "./FrameSvg";
import { spot } from "./path.paint";

const { dotSize, dotRim, labelGap } = pathConfig.line;

/** A dark dot under each white one, so they show on any picture. */
const LAYERS = [
  { className: "stroke-background", width: dotSize + 2 * dotRim },
  { className: "stroke-white", width: dotSize },
];

interface TripDotsProps {
  path: MotionPath;
  /** Where the dots are along the path (`tripPlaces`). */
  places: readonly number[];
  format: ProjectFormat;
}

/** The speed of a trip as dots on its path, far apart where it is fast, and the words start and end. */
export function TripDots({ path, places, format }: TripDotsProps) {
  const dots = dotsData(path, places);
  const ends = [
    { word: "start", index: 0 },
    ...(path.closed ? [] : [{ word: "end", index: path.points.length - 1 }]),
  ];
  return (
    <>
      <FrameSvg format={format}>
        {LAYERS.map(({ className, width }) => (
          <path
            key={className}
            data-trip-dots
            d={dots}
            fill="none"
            className={className}
            strokeWidth={width}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </FrameSvg>
      {ends.map(({ word, index }) => {
        const { x, y } = path.points[index]!;
        return (
          <span
            key={word}
            data-trip-end={index}
            className={cn(
              "pointer-events-none absolute -translate-x-1/2 select-none rounded-xs",
              "bg-background/85 px-1 font-hand text-2xs text-foreground",
            )}
            style={{ ...spot(x, y, format), marginTop: labelGap }}
          >
            {word}
          </span>
        );
      })}
    </>
  );
}
