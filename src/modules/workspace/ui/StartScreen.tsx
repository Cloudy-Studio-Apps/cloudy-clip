import { X } from "lucide-react";
import { useEffect } from "react";
import { useStore } from "zustand";
import { createLogger, useModule } from "@/core";
import { IconButton, Wordmark } from "@/ui";
import { workspaceRef } from "../workspace.ref";
import { AllProjects } from "./AllProjects";
import { NewProjectColumn } from "./NewProjectColumn";
import { RecentColumn } from "./RecentColumn";

const log = createLogger("workspace.start");

/**
 * The start screen, over the whole window: new project on the left, recent ones on the right, or
 * all of them. The editor stays mounted behind it; closing it (Esc, Close) shows the open project.
 */
export function StartScreen() {
  const { ui, recents } = useModule(workspaceRef);
  const start = useStore(ui, (s) => s.start);
  const shown = start !== "hidden";

  useEffect(() => {
    if (!shown) return;
    recents
      .refresh()
      .catch((error: unknown) => log.warn("Could not check the recent files", error));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") ui.setState({ start: "hidden" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown, recents, ui]);

  if (!shown) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cloudy Clip"
      className="pointer-events-auto absolute inset-0 flex flex-col overflow-y-auto bg-background text-foreground"
    >
      <header className="flex items-center justify-between px-4 py-3">
        <Wordmark />
        <IconButton label="Close" onClick={() => ui.setState({ start: "hidden" })}>
          <X className="size-4" />
        </IconButton>
      </header>
      <div className="mx-auto w-full max-w-[880px] px-4 py-6">
        {start === "all" ? (
          <AllProjects />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[240px_1fr]">
            <NewProjectColumn />
            <RecentColumn />
          </div>
        )}
      </div>
    </div>
  );
}
