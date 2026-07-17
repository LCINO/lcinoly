import { BarChart3, Globe2, LayoutGrid, Link2, MonitorSmartphone, MousePointerClick, Chrome, GripVertical, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ComponentType, ReactNode } from "react";

export type WidgetType =
  | "kpi_summary"
  | "clicks_chart"
  | "top_links"
  | "top_countries"
  | "device_breakdown"
  | "browser_breakdown";

export type WidgetDef = {
  type: WidgetType;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  minW: number;
  minH: number;
  defaultW: number;
  defaultH: number;
};

export const WIDGET_DEFS: Record<WidgetType, WidgetDef> = {
  kpi_summary: {
    type: "kpi_summary",
    title: "KPI Summary",
    description: "Total links, clicks, active links, and clicks today.",
    icon: MousePointerClick,
    minW: 4, minH: 3, defaultW: 6, defaultH: 3,
  },
  clicks_chart: {
    type: "clicks_chart",
    title: "Clicks over time",
    description: "A trend chart of clicks across your selected range.",
    icon: BarChart3,
    minW: 4, minH: 4, defaultW: 8, defaultH: 5,
  },
  top_links: {
    type: "top_links",
    title: "Top links",
    description: "Your best performing short links.",
    icon: Link2,
    minW: 3, minH: 4, defaultW: 4, defaultH: 5,
  },
  top_countries: {
    type: "top_countries",
    title: "Top countries",
    description: "Where your clicks come from geographically.",
    icon: Globe2,
    minW: 3, minH: 4, defaultW: 4, defaultH: 5,
  },
  device_breakdown: {
    type: "device_breakdown",
    title: "Device breakdown",
    description: "Mobile, desktop, and tablet share of clicks.",
    icon: MonitorSmartphone,
    minW: 3, minH: 4, defaultW: 4, defaultH: 4,
  },
  browser_breakdown: {
    type: "browser_breakdown",
    title: "Browser breakdown",
    description: "Which browsers your visitors use.",
    icon: Chrome,
    minW: 3, minH: 4, defaultW: 4, defaultH: 4,
  },
};

export const WIDGET_LIST: WidgetDef[] = Object.values(WIDGET_DEFS);

function WidgetShell({
  def,
  editing,
  onRemove,
  children,
}: {
  def: WidgetDef;
  editing: boolean;
  onRemove?: () => void;
  children: ReactNode;
}) {
  const Icon = def.icon;
  return (
    <Card className="h-full w-full flex flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <Icon className="h-4 w-4" />
          </span>
          <CardTitle className="text-sm font-semibold truncate">{def.title}</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          {editing && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={onRemove}
                aria-label="Remove widget"
              >
                <X className="h-4 w-4" />
              </Button>
              <span
                className="drag-handle flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted cursor-grab active:cursor-grabbing"
                aria-label="Drag widget"
              >
                <GripVertical className="h-4 w-4" />
              </span>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-hidden">{children}</CardContent>
    </Card>
  );
}

function KpiSummary() {
  const items = [
    { label: "Total Links", value: "—" },
    { label: "Total Clicks", value: "—" },
    { label: "Active Links", value: "—" },
    { label: "Clicks Today", value: "—" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 h-full">
      {items.map((it) => (
        <div key={it.label} className="rounded-lg border border-border bg-muted/30 p-3 flex flex-col justify-center">
          <div className="text-xs text-muted-foreground">{it.label}</div>
          <div className="mt-1"><Skeleton className="h-6 w-16" /></div>
        </div>
      ))}
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="h-full w-full flex flex-col gap-2">
      <div className="flex-1 flex items-end gap-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="flex-1" style={{ height: `${30 + ((i * 37) % 60)}%` }} />
        ))}
      </div>
      <Skeleton className="h-3 w-full" />
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-md" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-2.5 w-1/3" />
          </div>
          <Skeleton className="h-4 w-10" />
        </div>
      ))}
    </div>
  );
}

function DonutSkeleton() {
  return (
    <div className="h-full w-full flex items-center justify-center">
      <div className="relative">
        <Skeleton className="h-32 w-32 rounded-full" />
        <div className="absolute inset-6 rounded-full bg-background" />
      </div>
    </div>
  );
}

export function WidgetRenderer({
  type,
  editing,
  onRemove,
}: {
  type: WidgetType;
  editing: boolean;
  onRemove?: () => void;
}) {
  const def = WIDGET_DEFS[type];
  if (!def) {
    return (
      <Card className="h-full w-full flex items-center justify-center">
        <div className="text-xs text-muted-foreground">Unknown widget: {type}</div>
      </Card>
    );
  }
  let body: ReactNode;
  switch (type) {
    case "kpi_summary": body = <KpiSummary />; break;
    case "clicks_chart": body = <ChartSkeleton />; break;
    case "top_links":
    case "top_countries": body = <ListSkeleton />; break;
    case "device_breakdown":
    case "browser_breakdown": body = <DonutSkeleton />; break;
  }
  return (
    <WidgetShell def={def} editing={editing} onRemove={onRemove}>
      {body}
    </WidgetShell>
  );
}

export function EmptyDashboardState({ onEdit }: { onEdit: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
        <LayoutGrid className="h-8 w-8" />
      </div>
      <h2 className="text-lg font-semibold">Your custom dashboard is empty</h2>
      <p className="mt-1 text-sm text-muted-foreground max-w-sm">
        Click Edit Layout to add your first widget and start building a dashboard tailored to your workflow.
      </p>
      <Button className="mt-6" onClick={onEdit}>Edit Layout</Button>
    </div>
  );
}

export function widgetCardClass(editing: boolean) {
  return cn("h-full", editing && "select-none");
}
