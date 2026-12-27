import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export type StatTone = "coral" | "pine" | "plum" | "amber" | "blue" | "danger";

const TONE: Record<StatTone, string> = {
  coral: "text-primary",
  pine: "text-chart-2",
  plum: "text-chart-3",
  amber: "text-chart-4",
  blue: "text-chart-5",
  danger: "text-destructive",
};

/** One number with its label. Used by every overview strip in the app. */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "coral",
  sub,
  hint,
  className,
}: {
  label: string;
  /** `undefined` renders the loading state. */
  value: number | string | undefined;
  icon: React.ComponentType<{ className?: string }>;
  tone?: StatTone;
  sub?: ReactNode;
  /** Optional element after the label, such as an info tooltip. */
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("premium-card group p-5", className)}>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className={cn("icon-nudge h-4 w-4 shrink-0", TONE[tone])} />
        <span className="truncate">{label}</span>
        {hint}
      </div>
      {value === undefined ? (
        <Skeleton className="mt-3 h-8 w-16" />
      ) : (
        <p className="mt-3 text-3xl font-semibold tabular-nums tracking-[-0.03em]">
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
      )}
      {sub && <p className="mt-1.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
