import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Loader2, Save, Zap } from "lucide-react";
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

export const Route = createFileRoute(
  "/_authenticated/_admin/dashboard/admin/integrations",
)({
  head: () => ({ meta: [{ title: "Integrations — Admin" }] }),
  component: AdminIntegrationsPage,
});

type VercelStatus = {
  has_token: boolean;
  has_project_id: boolean;
  has_team_id: boolean;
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
  const [status, setStatus] = useState<VercelStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [token, setToken] = useState("");
  const [projectId, setProjectId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [saving, setSaving] = useState(false);

  const loadStatus = async () => {
    setLoadingStatus(true);
    const { data, error } = await (supabase.rpc as unknown as (fn: string) => Promise<{ data: VercelStatus[] | null; error: { message: string } | null }>)("get_vercel_integration_status");
    setLoadingStatus(false);
    if (error) {
      toast.error(error.message ?? "Failed to load integration status");
      setStatus({
        has_token: false,
        has_project_id: false,
        has_team_id: false,
        updated_at: null,
      });
      return;
    }
    const row = (data ?? [])[0] as VercelStatus | undefined;
    setStatus(
      row ?? {
        has_token: false,
        has_project_id: false,
        has_team_id: false,
        updated_at: null,
      },
    );
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim() && !projectId.trim() && !teamId.trim()) {
      toast.error("Enter at least one value to save");
      return;
    }
    setSaving(true);
    const { error } = await (supabase.rpc as unknown as (fn: string, args: Record<string, string>) => Promise<{ error: { message: string } | null }>)("save_vercel_integration", {
      _token: token.trim() || "",
      _project_id: projectId.trim() || "",
      _team_id: teamId.trim() || "",
    });
    setSaving(false);
    if (error) {
      toast.error(error.message ?? "Failed to save credentials");
      return;
    }
    toast.success("Vercel credentials saved");
    setToken("");
    setProjectId("");
    setTeamId("");
    await loadStatus();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Zap className="h-6 w-6 text-primary" /> Integrations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure third-party services this app connects to. Values are stored
          encrypted at rest and only readable server-side — they are never sent
          back to the browser.
        </p>
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Vercel</CardTitle>
          <CardDescription>
            Used to programmatically add, verify, and remove custom domains via
            Vercel's Domains API. All three values are required for domain
            operations to work.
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
                  <StatusRow label="Project ID" ok={status.has_project_id} />
                  <StatusRow label="Team ID" ok={status.has_team_id} />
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
              <Label htmlFor="vercel-token">Vercel API Token</Label>
              <Input
                id="vercel-token"
                type="password"
                autoComplete="off"
                placeholder={status?.has_token ? "•••••••• (leave blank to keep current)" : "vercel_xxx…"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Vercel dashboard → Account Settings → Tokens → Create Token.
                Scope it to your team with domain-management permissions.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vercel-project-id">Project ID</Label>
              <Input
                id="vercel-project-id"
                type="password"
                autoComplete="off"
                placeholder={status?.has_project_id ? "•••••••• (leave blank to keep current)" : "prj_xxx…"}
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Vercel dashboard → your Project → Settings → General → Project ID.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vercel-team-id">Team ID</Label>
              <Input
                id="vercel-team-id"
                type="password"
                autoComplete="off"
                placeholder={status?.has_team_id ? "•••••••• (leave blank to keep current)" : "team_xxx…"}
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Vercel dashboard → your Team → Settings → General → Team ID.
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
