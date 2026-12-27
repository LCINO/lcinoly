import { chartTooltipContentStyle, chartTooltipLabelStyle, chartTooltipItemStyle, chartTooltipCursor, chartGridProps } from "@/components/chart-tooltip-style";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loader2, ShieldCheck, Database } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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

export const Route = createFileRoute("/_authenticated/_admin/dashboard/admin/rate-limits")({
  head: () => ({ meta: [{ title: "Rate limits — Admin" }] }),
  component: AdminRateLimitsPage,
});

type Setting = {
  key: "create_link" | "redirect" | "create_link_anon";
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
  create_link_anon: {
    title: "Anonymous link creation",
    description:
      "Applies to logged-out visitors using the homepage quick-shorten tool (hashed visitor key). Blocks further anonymous links when the cap is exceeded within the window.",
  },
  redirect: {
    title: "Redirect visits",
    description:
      "Applies per anonymous visitor (hashed client key). Blocks the redirect page when the cap is exceeded within the window.",
  },
};

function AdminRateLimitsPage() {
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

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
          <ShieldCheck className="h-6 w-6 text-primary" /> Rate limits
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tune the caps enforced on link creation and short-link redirects.
          Changes take effect on the next request — no redeploy needed.
        </p>
      </div>

      <UsageChart settings={rows ?? []} />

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

      <BioPageLimitCard />
      <ClickRetentionCard />
    </div>
  );
}

const RETENTION_OPTIONS: { value: number; label: string }[] = [
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 180, label: "180 days" },
  { value: 365, label: "1 year" },
  { value: 730, label: "2 years" },
  { value: 0, label: "Keep forever" },
];

function ClickRetentionCard() {
  const [initial, setInitial] = useState<number | null>(null);
  const [value, setValue] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value_int")
        .eq("key", "click_data_retention_days")
        .maybeSingle();
      if (cancelled) return;
      const v = data?.value_int ?? 365;
      setInitial(v);
      setValue(v);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = initial !== null && value !== initial;

  const handleSave = async () => {
    if (value === null) return;
    setSaving(true);
    const { error } = await supabase
      .from("app_settings")
      .update({ value_int: value })
      .eq("key", "click_data_retention_days");
    setSaving(false);
    if (error) {
      toast.error(error.message || "Failed to save");
      return;
    }
    setInitial(value);
    toast.success("Click data retention updated");
  };

  return (
    <Card className="premium-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Database className="h-5 w-5 text-primary" /> Click data retention
        </CardTitle>
        <CardDescription>
          Controls how long individual click records are kept. A daily job
          permanently deletes click rows older than the selected period. This
          affects analytics history — unique clicks, geo/device/browser
          breakdowns, languages, and CSV exports will no longer include data
          older than the retention window. Aggregate per-link click counts are
          preserved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="click-retention">Retention period</Label>
          <Select
            disabled={loading}
            value={value === null ? "" : String(value)}
            onValueChange={(v) => setValue(Number(v))}
          >
            <SelectTrigger id="click-retention">
              <SelectValue placeholder="Select retention" />
            </SelectTrigger>
            <SelectContent>
              {RETENTION_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={String(opt.value)}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleSave} disabled={saving || loading || !dirty}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save changes
          </Button>
          <Button
            variant="ghost"
            onClick={() => setValue(initial)}
            disabled={!dirty}
          >
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BioPageLimitCard() {
  const [value, setValue] = useState<string>("");
  const [initial, setInitial] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value_int")
        .eq("key", "max_bio_pages_per_user")
        .maybeSingle();
      if (cancelled) return;
      const v = data?.value_int ?? 1;
      setInitial(v);
      setValue(String(v));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = initial !== null && Number(value) !== initial;

  const handleSave = async () => {
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) {
      setError("Must be a positive whole number.");
      return;
    }
    setError(null);
    setSaving(true);
    const { error: upErr } = await supabase
      .from("app_settings")
      .update({ value_int: n })
      .eq("key", "max_bio_pages_per_user");
    setSaving(false);
    if (upErr) {
      toast.error(upErr.message || "Failed to save");
      return;
    }
    setInitial(n);
    toast.success("Bio page limit updated");
  };

  return (
    <Card className="premium-card">
      <CardHeader>
        <CardTitle className="text-lg">Max bio pages per user</CardTitle>
        <CardDescription>
          Caps how many bio pages any single user can create. Applies to all
          non-admin users.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="max-bio-pages">Limit</Label>
          <Input
            id="max-bio-pages"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={value}
            disabled={loading}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex items-center gap-2">
          <Button onClick={handleSave} disabled={saving || loading || !dirty}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save changes
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (initial !== null) setValue(String(initial));
              setError(null);
            }}
            disabled={!dirty}
          >
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}


type LookbackKey = "1h" | "24h" | "7d";
const LOOKBACKS: Record<LookbackKey, { label: string; seconds: number; bucket: number }> = {
  "1h": { label: "Last hour", seconds: 3600, bucket: 60 },
  "24h": { label: "Last 24 hours", seconds: 86_400, bucket: 3600 },
  "7d": { label: "Last 7 days", seconds: 7 * 86_400, bucket: 6 * 3600 },
};

type UsageRow = {
  action_type: string;
  bucket_start: string;
  allowed_count: number;
  blocked_count: number;
};

function UsageChart({ settings }: { settings: Setting[] }) {
  const [lookback, setLookback] = useState<LookbackKey>("24h");
  const [rows, setRows] = useState<UsageRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const cfg = LOOKBACKS[lookback];
      const { data, error } = await supabase.rpc("admin_rate_limit_usage", {
        _lookback_seconds: cfg.seconds,
        _bucket_seconds: cfg.bucket,
      });
      if (cancelled) return;
      setLoading(false);
      if (error) {
        toast.error("Failed to load usage");
        setRows([]);
        return;
      }
      setRows((data ?? []) as UsageRow[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [lookback]);

  const createSetting = settings.find((s) => s.key === "create_link");
  const redirectSetting = settings.find((s) => s.key === "redirect");

  return (
    <Card className="premium-card">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-lg">Recent usage</CardTitle>
          <CardDescription>
            Allowed vs blocked attempts over time, per action. Blocked bars
            count requests the limiter rejected during the selected range.
          </CardDescription>
        </div>
        <div className="flex shrink-0 gap-1 rounded-md border p-1">
          {(Object.keys(LOOKBACKS) as LookbackKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setLookback(k)}
              className={
                "rounded px-2 py-1 text-xs font-medium transition-colors " +
                (k === lookback
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground")
              }
            >
              {LOOKBACKS[k].label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <ChartBlock
          title="Link creation"
          subtitle={
            createSetting
              ? `Configured window: ${describeWindow(createSetting.window_seconds)} · cap: ${createSetting.max_actions}`
              : undefined
          }
          rows={rows}
          loading={loading}
          actionType="create_link"
          bucketSeconds={LOOKBACKS[lookback].bucket}
        />
        <ChartBlock
          title="Redirect visits"
          subtitle={
            redirectSetting
              ? `Configured window: ${describeWindow(redirectSetting.window_seconds)} · cap: ${redirectSetting.max_actions}`
              : undefined
          }
          rows={rows}
          loading={loading}
          actionType="redirect"
          bucketSeconds={LOOKBACKS[lookback].bucket}
        />
      </CardContent>
    </Card>
  );
}

function ChartBlock({
  title,
  subtitle,
  rows,
  loading,
  actionType,
  bucketSeconds,
}: {
  title: string;
  subtitle?: string;
  rows: UsageRow[] | null;
  loading: boolean;
  actionType: string;
  bucketSeconds: number;
}) {
  const data = useMemo(() => {
    if (!rows) return [];
    return rows
      .filter((r) => r.action_type === actionType)
      .map((r) => ({
        bucket: formatBucket(r.bucket_start, bucketSeconds),
        allowed: Number(r.allowed_count) || 0,
        blocked: Number(r.blocked_count) || 0,
      }));
  }, [rows, actionType, bucketSeconds]);

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, r) => ({
          allowed: acc.allowed + r.allowed,
          blocked: acc.blocked + r.blocked,
        }),
        { allowed: 0, blocked: 0 },
      ),
    [data],
  );

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {subtitle ? (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{totals.allowed}</span> allowed ·{" "}
          <span className="font-medium text-destructive">{totals.blocked}</span> blocked
        </div>
      </div>
      <div className="h-48 w-full">
        {loading ? (
          <Skeleton className="h-full w-full" />
        ) : data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            No activity in this range.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid {...chartGridProps} />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip
                cursor={chartTooltipCursor}
                contentStyle={chartTooltipContentStyle}
                labelStyle={chartTooltipLabelStyle}
                itemStyle={chartTooltipItemStyle}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="allowed" stackId="a" fill="hsl(var(--primary))" name="Allowed" />
              <Bar dataKey="blocked" stackId="a" fill="hsl(var(--destructive))" name="Blocked" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function formatBucket(iso: string, bucketSeconds: number): string {
  const d = new Date(iso);
  if (bucketSeconds < 3600) {
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  if (bucketSeconds < 86_400) {
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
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
    <Card className="premium-card">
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
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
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
