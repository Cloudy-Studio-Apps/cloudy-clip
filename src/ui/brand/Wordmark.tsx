import { cn } from "../lib/cn";
import { SealMark } from "./SealMark";

interface WordmarkProps {
  className?: string;
  /** The seal's size classes (and any animation). */
  seal?: string;
}

/** The logo: the seal beside "cloudy clip". */
export function Wordmark({ className, seal = "h-[30px] w-9" }: WordmarkProps) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <SealMark className={seal} />
      <span className="font-hand text-display font-extrabold leading-none tracking-[-0.01em]">
        cloudy clip
      </span>
    </span>
  );
}
