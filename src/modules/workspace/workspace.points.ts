import { definePoint } from "@/core";
import type { RelinkKind, StartScreenItem } from "./workspace.types";

/** Kinds of file a project keeps by path, listed in the relink dialog. `RelinkHost` reads them. */
export const relinkKinds = definePoint<RelinkKind>("workspace.relinkKinds", {
  keyOf: (kind) => kind.id,
});

/** Controls in the start screen's header, before Close. `StartScreen` reads them. */
export const startScreenItems = definePoint<StartScreenItem>("workspace.startScreenItems", {
  keyOf: (item) => item.id,
});
