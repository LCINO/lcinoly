import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Responsive, WidthProvider, type LayoutItem } from "react-grid-layout/legacy";
import { Plus, Pencil, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  EmptyDashboardState,
  WIDGET_CATEGORIES,
  WIDGET_DEFS,
  WIDGET_LIST,
  WidgetRenderer,
  type LinkLite,
  type WidgetType,
} from "@/components/custom-dashboard/widgets";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard/custom")({
  head: () => ({ meta: [{ title: "Custom Dashboard — Lcinoly" }] }),
  component: CustomDashboardPage,
});

const ResponsiveGridLayout = WidthProvider(Responsive);

type WidgetLayoutItem = {
  id: string;
  widget_type: WidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
};

const COLS = { lg: 12, md: 12, sm: 6, xs: 4, xxs: 2 } as const;
const BREAKPOINTS = { lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 } as const;
const ROW_HEIGHT = 60;

function findFreeSpot(items: WidgetLayoutItem[], w: number, h: number, cols = 12): { x: number; y: number } {
  // Simple algo: place at the bottom of the current stack.
  const maxY = items.reduce((m, it) => Math.max(m, it.y + it.h), 0);
  return { x: 0, y: maxY };
}

function genId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `w_${Math.random().toString(36).slice(2)}_${Date.now()}`;
}

function CustomDashboardPage() {
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const visibleWidgets = useMemo(
    () => WIDGET_LIST.filter((w) => !w.adminOnly || isAdmin === true),
    [isAdmin],
  );
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [items, setItems] = useState<WidgetLayoutItem[]>([]);
  const [dateRangeDays, setDateRangeDays] = useState<number>(30);
  const [addOpen, setAddOpen] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialized = useRef(false);
  const [links, setLinks] = useState<LinkLite[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("links")
        .select("id, short_code, title, original_url, click_count, is_active")
        .eq("user_id", user.id);
      if (cancelled) return;
      setLinks(error ? [] : (data ?? []));
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Fetch initial layout
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("dashboard_layouts")
        .select("layout, date_range_days")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        console.error("[custom-dashboard] load error", error);
      }
      if (data) {
        const arr = Array.isArray(data.layout) ? (data.layout as WidgetLayoutItem[]) : [];
        setItems(arr.filter((it) => it && it.widget_type in WIDGET_DEFS));
        setDateRangeDays(data.date_range_days ?? 30);
      }
      initialized.current = true;
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const persist = useCallback(
    async (nextItems: WidgetLayoutItem[], nextDateRange: number) => {
      if (!user) return;
      const { error } = await supabase
        .from("dashboard_layouts")
        .upsert(
          {
            user_id: user.id,
            layout: nextItems as unknown as import("@/integrations/supabase/types").Json,
            date_range_days: nextDateRange,
          },
          { onConflict: "user_id" },
        );
      if (error) {
        console.error("[custom-dashboard] save error", error);
        toast.error("Couldn't save layout");
      }
    },
    [user?.id],
  );

  const scheduleSave = useCallback(
    (nextItems: WidgetLayoutItem[], nextDateRange: number) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void persist(nextItems, nextDateRange);
      }, 500);
    },
    [persist],
  );

  const handleLayoutChange = useCallback(
    (layout: readonly LayoutItem[]) => {
      if (!initialized.current || !editing) return;
      setItems((prev) => {
        const byId = new Map(layout.map((l) => [l.i, l]));
        const next = prev.map((it) => {
          const l = byId.get(it.id);
          if (!l) return it;
          return { ...it, x: l.x, y: l.y, w: l.w, h: l.h };
        });
        scheduleSave(next, dateRangeDays);
        return next;
      });
    },
    [editing, dateRangeDays, scheduleSave],
  );

  const addWidget = useCallback(
    (type: WidgetType) => {
      const def = WIDGET_DEFS[type];
      setItems((prev) => {
        const pos = findFreeSpot(prev, def.defaultW, def.defaultH);
        const next: WidgetLayoutItem[] = [
          ...prev,
          {
            id: genId(),
            widget_type: type,
            x: pos.x,
            y: pos.y,
            w: def.defaultW,
            h: def.defaultH,
          },
        ];
        scheduleSave(next, dateRangeDays);
        return next;
      });
      setAddOpen(false);
    },
    [dateRangeDays, scheduleSave],
  );

  const removeWidget = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.filter((it) => it.id !== id);
        scheduleSave(next, dateRangeDays);
        return next;
      });
    },
    [dateRangeDays, scheduleSave],
  );

  const handleDateRangeChange = useCallback(
    (v: string) => {
      const n = parseInt(v, 10);
      if (!Number.isFinite(n)) return;
      setDateRangeDays(n);
      void persist(items, n);
    },
    [items, persist],
  );

  const layouts = useMemo(() => {
    const lg: LayoutItem[] = items.map((it) => {
      const def = WIDGET_DEFS[it.widget_type];
      return {
        i: it.id,
        x: it.x,
        y: it.y,
        w: it.w,
        h: it.h,
        minW: def.minW,
        minH: def.minH,
      };
    });
    return { lg, md: lg, sm: lg, xs: lg, xxs: lg };
  }, [items]);

  const isEmpty = !loading && items.length === 0;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">Custom Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Build your own layout — drag, resize, and pick the widgets you need.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(dateRangeDays)} onValueChange={handleDateRangeChange}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          {editing ? (
            <>
              <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Plus className="h-4 w-4 mr-1.5" />
                    Add Widget
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Add a widget</DialogTitle>
                    <DialogDescription>
                      Pick a widget to add to your dashboard. You can resize and reposition it after.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-5 pt-2">
                    {WIDGET_CATEGORIES.map((cat) => {
                      const items = visibleWidgets.filter((w) => w.category === cat);
                      if (items.length === 0) return null;
                      return (
                        <div key={cat}>
                          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {cat}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {items.map((def) => {
                              const Icon = def.icon;
                              return (
                                <button
                                  type="button"
                                  key={def.type}
                                  onClick={() => addWidget(def.type)}
                                  className="group text-left rounded-xl border border-border bg-card p-4 hover:border-primary/60 hover:bg-primary/5 transition-colors flex items-start gap-3"
                                >
                                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                                    <Icon className="h-4 w-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold">{def.title}</div>
                                    <div className="text-xs text-muted-foreground mt-0.5">
                                      {def.description}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </DialogContent>
              </Dialog>
              <Button onClick={() => setEditing(false)}>
                <Check className="h-4 w-4 mr-1.5" />
                Done Editing
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4 mr-1.5" />
              Edit Layout
            </Button>
          )}
        </div>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : isEmpty ? (
        <EmptyDashboardState onEdit={() => setEditing(true)} />
      ) : (
        <div className={cn("custom-dashboard-grid", editing && "edit-mode")}>
          <ResponsiveGridLayout
            className="layout"
            layouts={layouts}
            breakpoints={BREAKPOINTS}
            cols={COLS}
            rowHeight={ROW_HEIGHT}
            margin={[16, 16]}
            containerPadding={[0, 0]}
            isDraggable={editing}
            isResizable={editing}
            draggableHandle=".drag-handle"
            onLayoutChange={handleLayoutChange}
            compactType="vertical"
          >
            {items.map((it) => (
              <div key={it.id}>
                <WidgetRenderer
                  type={it.widget_type}
                  editing={editing}
                  onRemove={() => removeWidget(it.id)}
                  data={{ links, days: dateRangeDays }}
                />
              </div>
            ))}
          </ResponsiveGridLayout>
        </div>
      )}

      {editing && !isEmpty && (
        <p className="text-xs text-muted-foreground">
          Tip: drag widgets by the handle in the top-right corner, and resize from the bottom-right.
        </p>
      )}
    </div>
  );
}
