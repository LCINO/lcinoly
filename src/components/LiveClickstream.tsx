import { useEffect, useMemo, useRef, useState } from "react";
import { Radio, Pause, Play, Globe, Monitor, Smartphone, Tablet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_ROWS = 50;

export type LiveLinkMeta = {
  id: string;
  short_code: string;
  title: string | null;
};

type ClickRow = {
  id: string;
  link_id: string;
  clicked_at: string;
  device_type: string | null;
  browser: string | null;
  country: string | null;
  city: string | null;
};

type FeedItem = ClickRow & { _received_at: number };

function DeviceIcon({ device }: { device: string | null }) {
  const d = (device ?? "").toLowerCase();
  if (d === "mobile") return <Smartphone className="h-3.5 w-3.5" />;
  if (d === "tablet") return <Tablet className="h-3.5 w-3.5" />;
  return <Monitor className="h-3.5 w-3.5" />;
}

function timeAgo(iso: string, now: number): string {
  const then = new Date(iso).getTime();
  const s = Math.max(0, Math.floor((now - then) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleString();
}

export function LiveClickstream({ links }: { links: LiveLinkMeta[] | null }) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [paused, setPaused] = useState(false);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const pausedRef = useRef(paused);
  const bufferRef = useRef<FeedItem[]>([]);

  useEffect(() => {
    pausedRef.current = paused;
    // On resume, flush anything buffered while paused.
    if (!paused && bufferRef.current.length > 0) {
      const buf = bufferRef.current;
      bufferRef.current = [];
      setItems((prev) => [...buf, ...prev].slice(0, MAX_ROWS));
    }
  }, [paused]);

  // Tick every 15s so "time ago" labels refresh.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const linkById = useMemo(() => {
    const m = new Map<string, LiveLinkMeta>();
    if (links) for (const l of links) m.set(l.id, l);
    return m;
  }, [links]);
    const m = new Map<string, LiveLinkMeta>();
    if (links) for (const l of links) m.set(l.id, l);
    return m;
  }, [links]);

  useEffect(() => {
    if (!links || links.length === 0) return;
    const idSet = new Set(links.map((l) => l.id));

    const channel = supabase
      .channel("clickstream-inserts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "clicks" },
        (payload) => {
          const row = payload.new as ClickRow;
          // RLS already restricts to the user's clicks, but be defensive:
          // ignore any row whose link isn't in the current user's link set.
          if (!idSet.has(row.link_id)) return;
          const item: FeedItem = { ...row, _received_at: Date.now() };
          if (pausedRef.current) {
            bufferRef.current = [item, ...bufferRef.current].slice(0, MAX_ROWS);
            return;
          }
          setItems((prev) => [item, ...prev].slice(0, MAX_ROWS));
        },
      )
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [links]);

  const noLinks = links !== null && links.length === 0;

  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
              <Radio className="h-4 w-4" />
            </span>
            Live clickstream
            <span
              className={cn(
                "ml-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
                connected && !paused
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                  : paused
                    ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
                    : "border-border bg-muted/40 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  connected && !paused
                    ? "bg-emerald-400 animate-pulse"
                    : paused
                      ? "bg-amber-400"
                      : "bg-muted-foreground/60",
                )}
              />
              {paused ? "Paused" : connected ? "Live" : "Connecting"}
            </span>
          </CardTitle>
          <CardDescription>
            New clicks across all your links, as they happen. Showing the last{" "}
            {MAX_ROWS}.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPaused((p) => !p)}
          disabled={noLinks}
        >
          {paused ? (
            <>
              <Play className="mr-2 h-4 w-4" /> Resume
              {bufferRef.current.length > 0 && (
                <span className="ml-2 rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] text-primary">
                  +{bufferRef.current.length}
                </span>
              )}
            </>
          ) : (
            <>
              <Pause className="mr-2 h-4 w-4" /> Pause
            </>
          )}
        </Button>
      </CardHeader>
      <CardContent>
        {noLinks ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            You don't have any links yet. Create one to start receiving clicks.
          </p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
            </span>
            <p className="text-sm text-muted-foreground">
              Waiting for clicks…
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {items.map((it) => {
              const link = linkById.get(it.link_id);
              const fresh = now - it._received_at < 2500;
              return (
                <li
                  key={it.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 -mx-2 transition-colors",
                    fresh
                      ? "bg-primary/10 ring-1 ring-primary/30 animate-in fade-in slide-in-from-top-1"
                      : "hover:bg-muted/50",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="truncate font-medium text-primary">
                        /{link?.short_code ?? "…"}
                      </span>
                      {link?.title ? (
                        <span className="truncate text-muted-foreground">
                          · {link.title}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <DeviceIcon device={it.device_type} />
                        {it.device_type ?? "—"}
                      </span>
                      <span>{it.browser ?? "—"}</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3.5 w-3.5" />
                        {it.country ?? "—"}
                        {it.city ? `, ${it.city}` : ""}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {timeAgo(it.clicked_at, now)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
