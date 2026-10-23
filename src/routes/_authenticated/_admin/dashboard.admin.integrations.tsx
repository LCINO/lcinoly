import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Cloud,
  Copy,
  Loader2,
  Play,
  Save,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import workerSource from "../../../../scripts/cloudflare-worker-lcino.js?raw";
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

export const Route = createFileRoute(
  "/_authenticated/_admin/dashboard/admin/integrations",
)({
  head: () => ({ meta: [{ title: "Integrations — Admin" }] }),
  component: AdminIntegrationsPage,
});

type CloudflareStatus = {
  has_token: boolean;
  has_account_id: boolean;
  has_zone_id: boolean;
  updated_at: string | null;
};

function StatusRow({ label, ok }: { label: string; ok: boolean }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {ok ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
      ) : (
        <Circle className="h-4 w-4 text-muted-foreground" />
      )}
      <span className={ok ? "" : "text-muted-foreground"}>{label}</span>
      {ok ? (
        <span className="ml-auto text-xs text-muted-foreground">Configured</span>
      ) : (
        <span className="ml-auto text-xs text-muted-foreground">Not set</span>
      )}
    </li>
  );
}

function AdminIntegrationsPage() {
  const [status, setStatus] = useState<CloudflareStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [token, setToken] = useState("");
  const [accountId, setAccountId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [saving, setSaving] = useState(false);

  const loadStatus = async () => {
    setLoadingStatus(true);
    const { data, error } = await (supabase.rpc as unknown as (fn: string) => Promise<{ data: CloudflareStatus[] | null; error: { message: string } | null }>)("get_cloudflare_integration_status");
    setLoadingStatus(false);
    if (error) {
      toast.error(error.message ?? "Failed to load integration status");
      setStatus({
        has_token: false,
        has_account_id: false,
        has_zone_id: false,
        updated_at: null,
      });
      return;
    }
    const row = (data ?? [])[0] as CloudflareStatus | undefined;
    setStatus(
      row ?? {
        has_token: false,
        has_account_id: false,
        has_zone_id: false,
        updated_at: null,
      },
    );
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim() && !accountId.trim() && !zoneId.trim()) {
      toast.error("Enter at least one value to save");
      return;
    }
    setSaving(true);
    const { error } = await (supabase.rpc as unknown as (fn: string, args: Record<string, string>) => Promise<{ error: { message: string } | null }>)("save_cloudflare_integration", {
      _token: token.trim() || "",
      _account_id: accountId.trim() || "",
      _zone_id: zoneId.trim() || "",
    });
    setSaving(false);
    if (error) {
      toast.error(error.message ?? "Failed to save credentials");
      return;
    }
    toast.success("Cloudflare credentials saved");
    setToken("");
    setAccountId("");
    setZoneId("");
    await loadStatus();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Cloud className="h-6 w-6 text-primary" /> Integrations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure third-party services this app connects to. Values are stored
          encrypted at rest and only readable server-side — they are never sent
          back to the browser.
        </p>
      </div>

      <Card className="premium-card">
        <CardHeader>
          <CardTitle className="text-lg">Cloudflare for SaaS</CardTitle>
          <CardDescription>
            Used to programmatically add, verify, and remove custom domains via
            Cloudflare's Custom Hostnames API. API Token and Zone ID are
            required for domain operations; Account ID is optional.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="mb-2 text-sm font-medium">Current status</h3>
            {loadingStatus || !status ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <>
                <ul className="space-y-1.5 rounded-md border border-border/60 bg-muted/30 p-3">
                  <StatusRow label="API Token" ok={status.has_token} />
                  <StatusRow label="Account ID" ok={status.has_account_id} />
                  <StatusRow label="Zone ID" ok={status.has_zone_id} />
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  {status.updated_at
                    ? `Last updated ${new Date(status.updated_at).toLocaleString()}`
                    : "Not configured yet"}
                </p>
              </>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cf-token">Cloudflare API Token</Label>
              <Input
                id="cf-token"
                type="password"
                autoComplete="off"
                placeholder={status?.has_token ? "•••••••• (leave blank to keep current)" : "cfat_xxx…"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Cloudflare dashboard → My Profile → API Tokens → Create Token.
                Give it permissions to read the zone and edit Custom Hostnames
                (Cloudflare for SaaS) on the SaaS zone.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cf-account-id">Account ID</Label>
              <Input
                id="cf-account-id"
                type="password"
                autoComplete="off"
                placeholder={status?.has_account_id ? "•••••••• (leave blank to keep current)" : "32-character hex…"}
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Cloudflare dashboard → your domain → Overview → Account ID
                (right sidebar).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cf-zone-id">Zone ID</Label>
              <Input
                id="cf-zone-id"
                type="password"
                autoComplete="off"
                placeholder={status?.has_zone_id ? "•••••••• (leave blank to keep current)" : "32-character hex…"}
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Cloudflare dashboard → your SaaS zone (e.g. the zone customers'
                domains CNAME to) → Overview → Zone ID (right sidebar). This is
                the zone where Custom Hostnames are registered.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
              <p className="text-xs text-muted-foreground">
                Fields are cleared after saving. Only fill in values you want to
                change — blank fields keep the existing value.
              </p>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
