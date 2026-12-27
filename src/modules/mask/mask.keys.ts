import { defineKeyTarget, keyField, type NumberFieldOptions } from "@/modules/animation";
import { MASK_RANGES, orderedMasks, projectRef, type ClipMask } from "@/modules/project";
import { updateMask } from "./mask.commands";
import { setPoints } from "./mask.points.commands";
import { POINT_COORDS, pointPath } from "./logic/keys";

const MASK_FIELDS = ["opacity", "feather", "expansion", "x", "y", "rotation"] as const;
const SHAPE_FIELDS = ["width", "height", "roundness", "points", "inner", "scale"] as const;
const LABELS: Record<string, string> = { x: "X", y: "Y", inX: "In X", inY: "In Y" };
/** A mask's own `x` and `y` are where it sits; a point's are just its coordinates. */
const MASK_LABELS: Record<string, string> = { x: "Position X", y: "Position Y" };
const PERCENT = { scale: 100, unit: "%" };
const PIXELS = { unit: "px" };
/** How each number shows, as in the mask's panel; `points` (a count) has no entry. */
const DISPLAY: Record<string, { scale?: number; unit?: string }> = {
  opacity: PERCENT,
  roundness: PERCENT,
  inner: PERCENT,
  x: PIXELS,
  y: PIXELS,
  width: PIXELS,
  height: PIXELS,
  feather: PIXELS,
  expansion: PIXELS,
  rotation: { unit: "°" },
  scale: { unit: "x" },
};
const label = (name: string) =>
  LABELS[name] ??
  (name.startsWith("out") ? `Out ${name.slice(3)}` : name[0]!.toUpperCase() + name.slice(1));

/**
 * Every keyable number of a picture clip's masks: `masks.<id>.opacity | feather | expansion | x | y |
 * rotation`, the shape's numbers (`masks.<id>.shape.width | height | roundness | points | inner |
 * scale`, by kind) and each path point's coordinates (`masks.<id>.shape.points.<pid>.x | y | inX |
 * inY | outX | outY`), one group per mask, labeled "<mask> · <field>" ("Mask 1 · Point 2 · X"; "Sky (2) · Feather" when two masks share a
 * name). When the last key goes,
 * `mask.update` or `mask.setPoints` makes the value static.
 */
export const maskKeys = defineKeyTarget({
  id: "mask.keys",
  fields(clip, track) {
    if (track.kind !== "video") return [];
    const masks = orderedMasks(clip);
    return masks.flatMap((mask, index) => {
      const id = mask.id;
      // Two masks may share a name: then each is told apart by its position.
      const twin = masks.some((m) => m !== mask && m.name === mask.name);
      const title = twin ? `${mask.name} (${index + 1})` : mask.name;
      const group = { prefix: `masks.${id}.`, label: title };
      const field = (
        path: string,
        name: string,
        key: string,
        read: (m: ClipMask) => number | undefined,
        commitStatic: NumberFieldOptions["commitStatic"],
      ) =>
        keyField.number({
          path,
          label: `${title} · ${name}`,
          section: title,
          group,
          shared: true,
          range: MASK_RANGES[key],
          // A point's coordinates have no range of their own, and are pixels.
          display: key === "" ? PIXELS : DISPLAY[key],
          read: (at) => {
            const found = at.masks?.[id];
            return (found && read(found)) ?? 0;
          },
          commitStatic,
        });
      const auto = mask.shape.kind === "auto"; // moved or rotated never: only feather, expansion, opacity
      const own = MASK_FIELDS.filter(
        (n) => !auto || (n !== "x" && n !== "y" && n !== "rotation"),
      ).map((name) =>
        field(
          `masks.${id}.${name}`,
          MASK_LABELS[name] ?? label(name),
          name,
          (m) => m[name],
          (run, ownerId, value) =>
            run.execute(updateMask, {
              clipId: ownerId,
              maskId: id,
              patch: { [name]: Number(value) },
            }),
        ),
      );
      const numbers = mask.shape as unknown as Record<string, unknown>;
      const shapeFields = SHAPE_FIELDS.filter((name) => typeof numbers[name] === "number").map(
        (name) =>
          field(
            `masks.${id}.shape.${name}`,
            label(name),
            name,
            (m) => (m.shape as unknown as Record<string, number>)[name],
            (run, ownerId, value) =>
              run.execute(updateMask, {
                clipId: ownerId,
                maskId: id,
                patch: { shape: { [name]: Number(value) } },
              }),
          ),
      );
      const shape = mask.shape;
      const points =
        shape.kind !== "path"
          ? []
          : shape.pointOrder.flatMap((pid, n) =>
              POINT_COORDS.map((c) =>
                field(
                  pointPath(id, pid, c),
                  `Point ${n + 1} · ${label(c)}`,
                  "",
                  (m) => (m.shape.kind === "path" ? m.shape.points[pid]?.[c] : undefined),
                  (run, ownerId, value) => {
                    const clip = run.require(projectRef).store.getState().clips[ownerId];
                    const now = clip?.masks?.[id];
                    if (now?.shape.kind !== "path" || !now.shape.points[pid])
                      return Promise.resolve();
                    const { points: stored, pointOrder } = now.shape;
                    const list = pointOrder.map((p) => ({ id: p, ...stored[p]! }));
                    list[pointOrder.indexOf(pid)]![c] = Number(value);
                    return run.execute(setPoints, { clipId: ownerId, maskId: id, points: list });
                  },
                ),
              ),
            );
      return [...own, ...shapeFields, ...points];
    });
  },
});
