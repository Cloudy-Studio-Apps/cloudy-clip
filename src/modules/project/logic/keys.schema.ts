import { z } from "zod";
import type { KeyEase } from "../project.types";
import type { EaseSchema } from "./ease/ease.types";
import { EASE_KINDS } from "./ease/kinds";

/** What a key does on the way to the next one. */
export const keyEase = z.discriminatedUnion(
  "kind",
  Object.values(EASE_KINDS).map((kind) => kind.schema) as [EaseSchema, ...EaseSchema[]],
) satisfies z.ZodType<KeyEase>;
