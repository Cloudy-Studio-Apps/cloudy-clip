import { useMemo } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { cn, Popover } from "@/ui";
import { collabRef } from "../collab.ref";
import { CollabAvatar } from "./CollabAvatar";
import { CollabPanel } from "./CollabPanel";

/** Agents in the top bar. With more than these, the row fades out and the panel has the rest. */
const MAX_AGENTS = 5;

/** Everyone in the project, like a shared doc. Opens the panel about them. */
export function CollabAvatars() {
  const { store } = useModule(collabRef);
  const collaborators = useStore(store, (state) => state.collaborators);
  const blocked = useStore(store, (state) => state.blocked);
  // Agents first, those at work before idle ones, then the user, as in the prototype.
  const people = useMemo(
    () =>
      Object.values(collaborators).sort(
        (a, b) =>
          Number(a.kind === "local") - Number(b.kind === "local") ||
          Number(a.idle) - Number(b.idle),
      ),
    [collaborators],
  );
  const agents = people.filter((who) => who.kind !== "local");
  const more = agents.length > MAX_AGENTS;
  // Backwards, so the fade takes the idle ones and those at work sit next to the user.
  const shown = [
    ...agents.slice(0, MAX_AGENTS).reverse(),
    ...people.filter((who) => who.kind === "local"),
  ];

  return (
    <Popover
      trigger={
        <button
          type="button"
          aria-label={`Collaborators (${people.length})`}
          className={cn(
            "flex cursor-pointer items-center p-0.5 [&>*+*]:-ml-1.5",
            more && "[mask-image:linear-gradient(to_right,transparent,black_3.5rem)]",
          )}
        >
          {shown.map((who) => (
            <CollabAvatar key={who.id} who={who} off={blocked.includes(who.id)} />
          ))}
        </button>
      }
    >
      <CollabPanel people={people} blocked={blocked} />
    </Popover>
  );
}
