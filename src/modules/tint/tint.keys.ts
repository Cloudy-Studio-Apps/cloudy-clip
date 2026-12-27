import { defineKeyTarget, keyField } from "@/modules/animation";
import {
  GRADE_RANGES,
  correctionOf,
  projectRef,
  type Clip,
  type Correction,
  type CorrectionValues,
} from "@/modules/project";
import { KEYABLE_VALUES, fieldLabel, leafAt, withLeaf } from "./logic/keyable";
import { numberOf } from "./logic/stack";
import { setCorrection } from "./tint.node.commands";

/** The correction `id` of a clip's own grade, or undefined. */
function correctionIn(clip: Pick<Clip, "grade">, id: string): Correction | undefined {
  const node = clip.grade && Object.hasOwn(clip.grade.nodes, id) ? clip.grade.nodes[id] : undefined;
  return node?.kind === "correct" ? node : undefined;
}

/**
 * Every keyable number of every correction of a clip's own grade (`KEYABLE_VALUES` under
 * `grade.nodes.<id>.values.`, and `grade.nodes.<id>.opacity`), labeled "<nn> <name> · <Field>".
 * Only a clip on a video track with a grade has any; shot group and timeline grades aren't keyed.
 * When the last key goes, `tint.setCorrection` makes the value static (a wheel or group written
 * whole with that one number changed).
 */
export const tintKeys = defineKeyTarget({
  id: "tint.keys",
  fields(clip, track) {
    const grade = clip.grade;
    if (track.kind !== "video" || !grade) return [];
    const numbers = numberOf(grade);
    return Object.entries(grade.nodes).flatMap(([id, node]) => {
      if (node.kind !== "correct") return [];
      const head = `${numbers[id] ?? ""} ${node.name || "Correction"}`.trim();
      const group = { prefix: `grade.nodes.${id}.`, label: head };
      const opacity = keyField.number({
        path: `grade.nodes.${id}.opacity`,
        label: `${head} · Opacity`,
        section: head,
        group,
        shared: true,
        range: { min: 0, max: 1 },
        display: { scale: 100, unit: "%" },
        read: (at) => correctionIn(at, id)?.opacity ?? 1,
        commitStatic: (run, ownerId, value) =>
          run.execute(setCorrection, {
            target: { clipId: ownerId },
            nodeId: id,
            patch: { opacity: Number(value) },
          }),
      });
      const values = KEYABLE_VALUES.map((sub) =>
        keyField.number({
          path: `grade.nodes.${id}.values.${sub}`,
          label: `${head} · ${fieldLabel(sub)}`,
          section: head,
          group,
          shared: true,
          range: GRADE_RANGES[sub],
          read: (at) => {
            const found = correctionIn(at, id);
            return found ? (leafAt(correctionOf(found), sub) as number) : 0;
          },
          commitStatic(run, ownerId, value) {
            const clip = run.require(projectRef).store.getState().clips[ownerId];
            const found = clip && correctionIn(clip, id);
            const top = sub.split(".")[0] as keyof CorrectionValues;
            const stored = found ? correctionOf(found) : undefined;
            const patch = withLeaf(stored ? { [top]: stored[top] } : {}, sub, Number(value));
            return run.execute(setCorrection, {
              target: { clipId: ownerId },
              nodeId: id,
              patch: { values: patch as Partial<CorrectionValues> },
            });
          },
        }),
      );
      return [...values, opacity];
    });
  },
});
