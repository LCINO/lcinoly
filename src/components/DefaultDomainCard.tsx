import { useEffect, useState } from "react";
import { Loader2, Globe2, Pencil, Save, X, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import {
  useDefaultShortDomain,
  DEFAULT_SHORT_DOMAIN_QUERY_KEY,
} from "@/hooks/use-default-short-domain";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const HOST_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

function normalize(v: string) {
  return v
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
}

/**
 * Admin-editable "default short domain" — the fallback host used by
 * `buildShortUrl` whenever a link/bio page has no `domain_id`. Read-only
 * for non-admins (RLS enforces the same on the DB side).
 */
export function DefaultDomainCard() {
  const isAdmin = useIsAdmin();
  const { domain, isLoading, refetch } = useDefaultShortDomain();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!editing) setValue(domain);
  }, [domain, editing]);

  async function save() {
    const v = normalize(value);
    if (!HOST_RE.test(v)) {
      toast.error("Enter a valid hostname like example.com");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("app_settings")
      .upsert(
        { key: "default_short_domain", value_text: v, updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    setSaving(false);
    if (error) {
      toast.error(error.message || "Failed to update default domain");
      return;
    }
    toast.success("Default domain updated");
    setEditing(false);
    await queryClient.invalidateQueries({ queryKey: DEFAULT_SHORT_DOMAIN_QUERY_KEY });
    void refetch();
  }

  return (
    <Card className="rounded-xl border-border/60 shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Globe2 className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Default domain</CardTitle>
        </div>
        <CardDescription>
          The fallback domain shown for links and bio pages that don't have a
          custom domain assigned.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : editing && isAdmin ? (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="default-domain">Default domain</Label>
              <Input
                id="default-domain"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="lcinoly.lovable.app"
                autoComplete="off"
                spellCheck={false}
              />
              <p className="text-xs text-muted-foreground">
                Bare hostname only — no <code>https://</code>, no path.
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => void save()} disabled={saving || !value.trim()}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setValue(domain);
                }}
                disabled={saving}
              >
                <X className="mr-2 h-4 w-4" /> Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-sm">{domain}</p>
              {!isAdmin && (
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <ShieldAlert className="h-3 w-3" />
                  Only admins can change this.
                </p>
              )}
            </div>
            {isAdmin && (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
