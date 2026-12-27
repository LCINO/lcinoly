import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Lcinoly mark: an "L" drawn as the shortest route between two points.
 * Same family as the other Lcino product tiles (rounded tile, L, one dot).
 */
export function LogoMark({
  className,
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("h-8 w-8 shrink-0", className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--coral-1)" />
          <stop offset="1" stopColor="var(--coral-2)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${id})`} />
      <path
        d="M10 11.5V18a4 4 0 0 0 4 4h5.5"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="10" cy="9" r="3.4" fill="var(--ink)" />
      <circle
        cx="22.6"
        cy="22"
        r="3.4"
        fill="white"
        className={animated ? "animate-hop" : undefined}
      />
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  byline = false,
  animated = false,
}: {
  className?: string;
  markClassName?: string;
  /** Show the "by Lcino" line under the name. */
  byline?: boolean;
  animated?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={markClassName} animated={animated} />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-semibold tracking-[-0.02em]">Lcinoly</span>
        {byline && <span className="mt-1 text-[11px] opacity-60">by Lcino</span>}
      </span>
    </span>
  );
}
