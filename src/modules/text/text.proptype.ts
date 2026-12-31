import { definePropType } from "@/modules/element";
import { textAnimationsSchema } from "./logic/animations.schema";

/** The `text-animations` prop type: the list of what moves a text. Hidden, so its control is never asked for. */
export const textAnimationsType = definePropType({
  name: "text-animations",
  control: "text-animations",
  schema: () =>
    textAnimationsSchema.describe(
      "How the words move by letter, word or line; add and change them with the kinetic tools",
    ),
});
