import { useId } from "react";
import { cn } from "@/lib/utils";

const ROUTE = "M10 9v9a4 4 0 0 0 4 4h8.6";
const PART = "[transform-box:fill-box] [transform-origin:center]";

/**
 * Lcinoly mark: an "L" drawn as the shortest route between two points.
 * It loops the product in miniature: a visitor leaves the first point, follows
 * the route and lands on the second. With reduced motion it rests as drawn.
 */
export function LogoMark({ className }: { className?: string }) {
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
      <circle cx="10" cy="9" r="3.4" fill="var(--ink)" className={cn(PART, "animate-logo-start")} />
      <circle
        cx="22.6"
        cy="22"
        r="3.4"
        fill="none"
        stroke="white"
        opacity="0"
        className={cn(PART, "animate-logo-ring")}
      />
      <circle cx="22.6" cy="22" r="3.4" fill="white" className={cn(PART, "animate-logo-end")} />
      {/* A dash of almost no length with round caps is the travelling dot. */}
      <path
        d={ROUTE}
        pathLength={1}
        fill="none"
        stroke="white"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeDasharray="0.001 2"
        opacity="0"
        className="animate-logo-travel"
      />
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  byline = false,
}: {
  className?: string;
  markClassName?: string;
  /** Show the "by Lcino" line under the name. */
  byline?: boolean;
}) {
  return (
    <span className={cn("group/logo inline-flex items-center gap-2.5", className)}>
      <span className="shrink-0 transition-transform duration-500 group-hover/logo:[transform:perspective(200px)_rotateY(-18deg)_rotateX(8deg)]">
        <LogoMark className={markClassName} />
      </span>
      <span className="flex flex-col leading-none">
        <span className="sr-only">Lcinoly</span>
        <span aria-hidden className="flex text-[17px] font-semibold tracking-[-0.02em]">
          {[..."Lcinoly"].map((letter, i) => (
            <span
              key={i}
              className="inline-block transition-transform duration-300 group-hover/logo:-translate-y-0.5"
              style={{ transitionDelay: `${i * 35}ms` }}
            >
              {letter}
            </span>
          ))}
        </span>
        {byline && <span className="mt-1 text-[11px] opacity-60">by Lcino</span>}
      </span>
    </span>
  );
}
