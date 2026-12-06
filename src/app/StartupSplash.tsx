import { Wordmark } from "@/ui";

/** What shows while modules load: the logo, with the seal bobbing as it waits. */
export function StartupSplash() {
  return (
    <div className="grid h-screen place-items-center bg-background text-foreground">
      {/* Fades in late, so a fast start shows only the background and never flashes. */}
      <Wordmark
        seal="h-[30px] w-9 animate-bob"
        className="opacity-0 animate-[appear_0.3s_0.25s_forwards]"
      />
    </div>
  );
}
