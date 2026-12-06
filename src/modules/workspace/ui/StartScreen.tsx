import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { ErrorBoundary, createLogger, useModule, usePoint } from "@/core";
import { IconButton, Wordmark } from "@/ui";
import { startScreenItems } from "../workspace.points";
import { workspaceRef } from "../workspace.ref";
import { AllProjects } from "./AllProjects";
import { NewProjectColumn } from "./NewProjectColumn";
import { RecentColumn } from "./RecentColumn";

const log = createLogger("workspace.start");

/**
 * The start screen, over the whole window: new project on the left, recent ones on the right, or
 * all of them. The editor stays mounted behind it; closing it (Esc, Close) shows the open project. While it shows,
 * the editor's shortcuts don't run.
 */
export function StartScreen() {
  const { ui, recents } = useModule(workspaceRef);
  const start = useStore(ui, (s) => s.start);
  const shown = start !== "hidden";
  const items = usePoint(startScreenItems);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shown) return;
    // Focus here, so keys meant for the editor stop at this screen instead of acting unseen.
    rootRef.current?.focus();
    recents
      .refresh()
      .catch((error: unknown) => log.warn("Could not check the recent files", error));
  }, [shown, recents]);

  if (!shown) return null;
  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Cloudy Clip"
      tabIndex={-1}
      className="pointer-events-auto absolute inset-0 flex flex-col overflow-y-auto bg-background text-foreground outline-none"
      onKeyDown={(event) => {
        // The editor is hidden behind, so none of its shortcuts run from here.
        event.stopPropagation();
        if (event.key === "Escape") ui.setState({ start: "hidden" });
      }}
    >
      <header className="flex items-center justify-between px-4 py-3">
        <Wordmark />
        <div className="flex items-center gap-1">
          {[...items]
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map(({ id, component: Item }) => (
              <ErrorBoundary key={id} name={id}>
                <Item />
              </ErrorBoundary>
            ))}
          <IconButton label="Close" onClick={() => ui.setState({ start: "hidden" })}>
            <X className="size-4" />
          </IconButton>
        </div>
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
