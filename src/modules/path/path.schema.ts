import { z } from "zod";
import { PATH_SHAPES } from "./logic/shapes";

const coordinate = z.number().finite();

/** A path's points, as commands take them: two or more, handles as offsets from the point. */
export const pathPoints = z
  .array(
    z.object({
      x: coordinate,
      y: coordinate,
      inX: coordinate.default(0),
      inY: coordinate.default(0),
      outX: coordinate.default(0),
      outY: coordinate.default(0),
    }),
  )
  .min(2, "A path needs at least two points.");

/** The id of a shape a path can start from. */
export const shapeId = z.enum(PATH_SHAPES.map(({ id }) => id));

/** A place in the frame, in output pixels from its center. */
export const framePlace = z.object({ x: coordinate, y: coordinate });
