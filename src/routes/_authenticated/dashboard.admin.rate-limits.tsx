import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/dashboard/admin/rate-limits")({
  head: () => ({ meta: [{ title: "Rate limits — Admin" }] }),
  component: AdminRateLimitsPage,
});

type Setting = {
  key: "create_link" | "redirect";
  max_actions: number;
  window_seconds: number;
  updated_at?: string;
};

const LABELS: Record<Setting["key"], { title: string; description: string }> = {
  create_link: {
    title: "Link creation",
    description:
      "Applies per signed-in user. Blocks creating new short links when the cap is exceeded within the window.",
  },
  redirect: {
    title: "Redirect visits",
    description:
      "Applies per anonymous visitor (hashed client key). Blocks the redirect page when the cap is exceeded within the window.",
  },
};

function AdminRateLimitsPage() {
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Setting[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("rate_limit_settings")
        .select("key, max_actions, window_seconds, updated_at")
        .order("key");
      if (cancelled) return;
      if (error) {
        toast.error("Failed to load rate-limit settings");
        setRows([]);
      } else {
        setRows((data ?? []) as Setting[]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isAdmin === null) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <Card className="rounded-xl border-border/60">
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <ShieldOff className="h-6 w-6 text-destructive" />
            </div>
            <h1 className="text-xl font-semibold">Admins only</h1>
            <p className="max-w-md text-sm text-muted-foreground">
              You don't have permission to view this page. If you should, ask
              an existing admin to grant you the <code>admin</code> role in{" "}
              <code>user_roles</code>.
            </p>
            <Button variant="outline" onClick={() => navigate({ to: "/dashboard" })}>
              Back to dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ShieldCheck className="h-6 w-6 text-primary" /> Rate limits
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tune the caps enforced on link creation and short-link redirects.
          Changes take effect on the next request — no redeploy needed.
        </p>
      </div>

      {rows === null ? (
        <>
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No settings found.</p>
      ) : (
        rows.map((row) => (
          <SettingCard
            key={row.key}
            row={row}
            onUpdated={(next) =>
              setRows((prev) =>
                prev ? prev.map((r) => (r.key === next.key ? next : r)) : prev,
              )
            }
          />
        ))
      )}
    </div>
  );
}

function SettingCard({
  row,
  onUpdated,
}: {
  row: Setting;
  onUpdated: (next: Setting) => void;
}) {
  const meta = LABELS[row.key];
  const [maxActions, setMaxActions] = useState(String(row.max_actions));
  const [windowSeconds, setWindowSeconds] = useState(String(row.window_seconds));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    Number(maxActions) !== row.max_actions ||
    Number(windowSeconds) !== row.window_seconds;

  const handleSave = async () => {
    const mx = Number(maxActions);
    const ws = Number(windowSeconds);
    if (!Number.isFinite(mx) || mx <= 0 || !Number.isInteger(mx)) {
      setError("Max actions must be a positive whole number.");
      return;
    }
    if (!Number.isFinite(ws) || ws <= 0 || !Number.isInteger(ws)) {
      setError("Window must be a positive whole number of seconds.");
      return;
    }
    setError(null);
    setSaving(true);
    const { data, error } = await supabase
      .from("rate_limit_settings")
      .update({ max_actions: mx, window_seconds: ws })
      .eq("key", row.key)
      .select("key, max_actions, window_seconds, updated_at")
      .single();
    setSaving(false);
    if (error || !data) {
      toast.error(error?.message ?? "Failed to save");
      return;
    }
    onUpdated(data as Setting);
    toast.success(`${meta.title} limit updated`);
  };

  const handleReset = () => {
    setMaxActions(String(row.max_actions));
    setWindowSeconds(String(row.window_seconds));
    setError(null);
  };

  const perWindow = describeWindow(Number(windowSeconds) || row.window_seconds);

  return (
    <Card className="rounded-xl border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">{meta.title}</CardTitle>
        <CardDescription>{meta.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${row.key}-max`}>Max actions</Label>
            <Input
              id={`${row.key}-max`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={maxActions}
              onChange={(e) => setMaxActions(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${row.key}-window`}>Window (seconds)</Label>
            <Input
              id={`${row.key}-window`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={windowSeconds}
              onChange={(e) => setWindowSeconds(e.target.value)}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Currently: up to <span className="font-medium text-foreground">{maxActions || "?"}</span>{" "}
          {row.key === "create_link" ? "links per user" : "redirects per visitor"} per{" "}
          <span className="font-medium text-foreground">{perWindow}</span>.
        </p>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex items-center gap-2">
          <Button onClick={handleSave} disabled={!dirty || saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Save changes
          </Button>
          <Button variant="ghost" onClick={handleReset} disabled={!dirty || saving}>
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function describeWindow(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "window";
  if (seconds % 3600 === 0) {
    const h = seconds / 3600;
    return h === 1 ? "hour" : `${h} hours`;
  }
  if (seconds % 60 === 0) {
    const m = seconds / 60;
    return m === 1 ? "minute" : `${m} minutes`;
  }
  return `${seconds} seconds`;
}
