import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  Globe,
  Loader2,
  Plus,
  Star,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Info,
  RefreshCcw,
  Copy,
  ExternalLink,
  Pencil,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { WebsiteDomainSetup, type WebsiteSetup } from "@/components/WebsiteDomainSetup";
import { verifyWebsiteDomain } from "@/lib/website-domain.functions";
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
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import { DefaultDomainCard } from "@/components/DefaultDomainCard";
import {
  cloudflareAddDomain,
  cloudflareCheckDomain,
  cloudflareRemoveDomain,
  type CloudflareDomainStatus,
  type CloudflareRemoveResult,
} from "@/lib/cloudflare.functions";

export const Route = createFileRoute("/_authenticated/dashboard/domains")({
  head: () => ({ meta: [{ title: "Domains — Lcinoly" }] }),
  component: DomainsPage,
});

type Domain = {
  id: string;
  domain: string;
  is_primary: boolean;
  verification_status: "pending" | "verified" | "failed";
  created_at: string;
  custom_404_url: string | null;
  favicon_url: string | null;
};

const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;
const FAVICON_MAX_BYTES = 100 * 1024;

function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
}

function isValidHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  });
}

function statusBadge(status: Domain["verification_status"]) {
  if (status === "verified") {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/15 border border-emerald-500/30">
        <CheckCircle2 className="mr-1 h-3 w-3" /> Verified
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge variant="destructive">
        <AlertCircle className="mr-1 h-3 w-3" /> Failed
      </Badge>
    );
  }
  return <Badge variant="secondary">Pending</Badge>;
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "Something went wrong";
}

function CopyableCell({ value }: { value: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.error("Copy failed");
    }
  };
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded bg-muted/40 px-2 py-1 font-mono text-xs">
        {value}
      </code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7 shrink-0"
        onClick={copy}
        aria-label={`Copy ${value}`}
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

function DnsInstructions({
  domain,
  status,
}: {
  domain: string;
  status: CloudflareDomainStatus;
}) {
  const hasValidation = status.verificationRecords.length > 0;
  const isApex = domain.split(".").length <= 2;
  return (
    <div className="space-y-4">
      {status.verified ? (
        <Alert className="border-emerald-500/40 bg-emerald-500/10">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <AlertTitle>Verified</AlertTitle>
          <AlertDescription>
            {domain} is active on Cloudflare — SSL is issued and no further DNS
            changes are required.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Add these DNS records at your registrar</AlertTitle>
          <AlertDescription>
            The hostname is registered on Cloudflare for{" "}
            <strong>{domain}</strong>. After adding the records, click{" "}
            <strong>Check status</strong> — the SSL certificate is issued
            automatically once validation completes.
          </AlertDescription>
        </Alert>
      )}

      {hasValidation && !status.verified && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Step 1 — Certificate validation (TXT / DCV)
          </p>
          <div className="space-y-2 rounded-lg border border-border/60 bg-card/40 p-3">
            {status.verificationRecords.map((v, i) => (
              <div
                key={`${v.type}-${v.name}-${i}`}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[80px_1fr_1fr] sm:items-center"
              >
                <Badge variant="outline" className="justify-self-start">
                  {v.type}
                </Badge>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    Name / Host
                  </p>
                  <CopyableCell value={v.name} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    Value
                  </p>
                  <CopyableCell value={v.value} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!status.verified ? (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {hasValidation ? "Step 2 — Point traffic to us" : "Point traffic to us"}
          </p>
          <div className="space-y-2 rounded-lg border border-border/60 bg-card/40 p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[80px_1fr_1fr] sm:items-center">
              <Badge variant="outline" className="justify-self-start">
                CNAME
              </Badge>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Name / Host
                </p>
                <CopyableCell value={domain} />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Value / Target
                </p>
                <CopyableCell value={status.cnameTarget} />
              </div>
            </div>
          </div>
          {isApex && (
            <p className="text-xs text-amber-400">
              For a root domain, your DNS provider must support CNAME
              flattening (Cloudflare and most major providers do). If yours
              doesn't, contact support for an alternative setup.
            </p>
          )}
          {!hasValidation && (
            <p className="text-xs text-muted-foreground">
              Cloudflare hasn't published the certificate validation record
              yet — add the CNAME above, then click <strong>Check status</strong>{" "}
              in a few minutes to get the TXT record.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function DomainsPage() {
  const { user } = useAuth();
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [newCustom404, setNewCustom404] = useState("");
  const isAdmin = useIsAdmin();
  const [hasWebsite, setHasWebsite] = useState(false);
  const [websiteSetup, setWebsiteSetup] = useState<WebsiteSetup | null>(null);
  const verifyWebsiteFn = useServerFn(verifyWebsiteDomain);
  const [newFaviconDataUrl, setNewFaviconDataUrl] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [instructionsFor, setInstructionsFor] = useState<{
    domain: string;
    status: CloudflareDomainStatus;
  } | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Domain | null>(null);
  const [editCustom404, setEditCustom404] = useState("");
  const [editFaviconDataUrl, setEditFaviconDataUrl] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const addDomainFn = useServerFn(cloudflareAddDomain);
  const checkDomainFn = useServerFn(cloudflareCheckDomain);
  const removeDomainFn = useServerFn(cloudflareRemoveDomain);

  async function load() {
    if (!user) return;
    const { data, error } = await supabase
      .from("custom_domains")
      .select("id, domain, is_primary, verification_status, created_at, custom_404_url, favicon_url")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });
    if (error) {
      toast.error("Failed to load domains");
    } else {
      setDomains((data ?? []) as Domain[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function applyStatusToDb(id: string, status: CloudflareDomainStatus) {
    const next: Domain["verification_status"] = status.verified
      ? "verified"
      : "pending";
    await supabase
      .from("custom_domains")
      .update({ verification_status: next })
      .eq("id", id);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const value = normalizeDomain(newDomain);
    if (!DOMAIN_RE.test(value)) {
      toast.error("Enter a valid domain like example.com");
      return;
    }
    const trimmed404 = newCustom404.trim();
    if (trimmed404 && !isValidHttpUrl(trimmed404)) {
      toast.error("Custom 404 URL must be a valid http(s) URL");
      return;
    }
    setAdding(true);

    // 1) Local insert first (bookkeeping row)
    const { data: inserted, error: insertErr } = await supabase
      .from("custom_domains")
      .insert({
        user_id: user.id,
        domain: value,
        verification_status: "pending",
        is_primary: false,
        custom_404_url: trimmed404 || null,
        favicon_url: newFaviconDataUrl,
      })
      .select("id")
      .maybeSingle();

    if (insertErr) {
      setAdding(false);
      if (insertErr.code === "23505") {
        toast.error("That domain is already claimed");
      } else {
        toast.error(insertErr.message || "Failed to add domain");
      }
      return;
    }

    // A domain that keeps its website has no custom hostname to register: it is
    // verified by a TXT record plus the router Worker or WordPress plugin.
    // Custom hostnames can only be registered by admins.
    if (hasWebsite || !isAdmin) {
      setAdding(false);
      setNewDomain("");
      setNewCustom404("");
      setNewFaviconDataUrl(null);
      setHasWebsite(false);
      setAddOpen(false);
      if (inserted?.id) setWebsiteSetup({ id: inserted.id, domain: value, check: null });
      void load();
      return;
    }

    // 2) Register the hostname on Cloudflare (Custom Hostnames)
    let status: CloudflareDomainStatus | null = null;
    try {
      status = await addDomainFn({ data: { domain: value } });
    } catch (err) {
      // Roll back the local row so the user can retry cleanly
      if (inserted?.id) {
        await supabase.from("custom_domains").delete().eq("id", inserted.id);
      }
      setAdding(false);
      toast.error(errorMessage(err));
      return;
    }

    // 3) Reconcile local status
    if (inserted?.id) {
      await applyStatusToDb(inserted.id, status);
    }

    setAdding(false);
    setNewDomain("");
    setNewCustom404("");
    setNewFaviconDataUrl(null);
    setAddOpen(false);

    if (status.verified) {
      toast.success(`${value} is already verified and live`);
    } else {
      setInstructionsFor({ domain: value, status });
      toast.success("Domain added — DNS setup required");
    }
    void load();
  }

  function openEdit(d: Domain) {
    setEditing(d);
    setEditCustom404(d.custom_404_url ?? "");
    setEditFaviconDataUrl(d.favicon_url ?? null);
  }

  async function handleFaviconFile(
    file: File | undefined,
    setter: (v: string | null) => void,
  ) {
    if (!file) {
      setter(null);
      return;
    }
    const nameOk = file.name.toLowerCase().endsWith(".ico");
    const typeOk =
      file.type === "image/x-icon" ||
      file.type === "image/vnd.microsoft.icon" ||
      file.type === "" ||
      nameOk;
    if (!nameOk || !typeOk) {
      toast.error("Favicon must be a .ico file");
      return;
    }
    if (file.size > FAVICON_MAX_BYTES) {
      toast.error(`Favicon must be under ${Math.round(FAVICON_MAX_BYTES / 1024)}KB`);
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setter(dataUrl);
    } catch {
      toast.error("Could not read the favicon file");
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const trimmed404 = editCustom404.trim();
    if (trimmed404 && !isValidHttpUrl(trimmed404)) {
      toast.error("Custom 404 URL must be a valid http(s) URL");
      return;
    }
    setSavingEdit(true);
    const { error } = await supabase
      .from("custom_domains")
      .update({
        custom_404_url: trimmed404 || null,
        favicon_url: editFaviconDataUrl,
      })
      .eq("id", editing.id);
    setSavingEdit(false);
    if (error) {
      toast.error(error.message || "Failed to save");
      return;
    }
    toast.success("Domain updated");
    setEditing(null);
    void load();
  }


  async function checkStatus(d: Domain) {
    setCheckingId(d.id);
    try {
      const website = await verifyWebsiteFn({ data: { id: d.id } });
      if (website.dns && website.connected) {
        setWebsiteSetup(null);
        toast.success(`${d.domain} is verified`);
        void load();
        return;
      }
      // Either sign of a website setup (or a non-admin) means: stay on it.
      if (website.dns || website.connected || !isAdmin || websiteSetup) {
        setWebsiteSetup({ id: d.id, domain: d.domain, check: website });
        return;
      }
      const status = await checkDomainFn({ data: { domain: d.domain } });
      await applyStatusToDb(d.id, status);
      if (status.verified) {
        toast.success(`${d.domain} is verified`);
      } else {
        setInstructionsFor({ domain: d.domain, status });
        toast.message("Still pending — DNS records below");
      }
      void load();
    } catch (err) {
      // No custom hostname for it: show how to connect it as a website domain.
      toast.message(errorMessage(err));
      setWebsiteSetup({ id: d.id, domain: d.domain, check: null });
    } finally {
      setCheckingId(null);
    }
  }

  async function setPrimary(id: string) {
    const { error } = await supabase
      .from("custom_domains")
      .update({ is_primary: true })
      .eq("id", id);
    if (error) {
      toast.error(error.message || "Failed to update");
      return;
    }
    toast.success("Primary domain updated");
    void load();
  }

  async function remove(d: Domain) {
    setRemovingId(d.id);
    // Cloudflare cleanup is best-effort: when it isn't configured or the API
    // call fails, the domain is still removed from the account (fallback),
    // with a clear warning about the possibly leftover custom hostname.
    let cf: CloudflareRemoveResult | null = null;
    let cfError: string | null = null;
    try {
      cf = await removeDomainFn({ data: { domain: d.domain } });
    } catch (err) {
      cfError = errorMessage(err);
    }
    // Local removal goes through an RPC that resolves short-code / username
    // collisions before the delete, so falling back to the default domain
    // never trips the unique indexes.
    const { data: rmData, error: rmError } = await supabase.rpc(
      "remove_custom_domain",
      { p_domain_id: d.id },
    );
    setRemovingId(null);
    const rm = rmData as
      | {
          ok?: boolean;
          error_code?: string;
          renamed_short_codes?: string[];
          renamed_usernames?: string[];
        }
      | null;
    if (rmError) {
      toast.error(rmError.message || "Failed to remove domain");
      return;
    }
    if (!rm?.ok) {
      const code = rm?.error_code ?? "unknown";
      toast.error(
        code === "not_found"
          ? "This domain is no longer on your account"
          : code === "unauthenticated"
            ? "Please sign in again and try again"
            : "Failed to remove domain",
      );
      void load();
      return;
    }
    const renamedCount =
      (rm.renamed_short_codes?.length ?? 0) +
      (rm.renamed_usernames?.length ?? 0);
    const cleanup = cf?.cloudflare;
    if (cleanup === "removed" || cleanup === "already_gone") {
      if (renamedCount > 0) {
        toast.success(
          `Domain removed — ${renamedCount} link/bio address${renamedCount > 1 ? "es" : ""} got a random suffix to resolve name conflicts on the default domain`,
        );
      } else {
        toast.success("Domain removed");
      }
    } else if (cleanup === "skipped") {
      toast.warning(
        "Removed from your account, but Cloudflare isn't configured — the custom hostname (if any) wasn't cleaned up. Remove it manually in your Cloudflare dashboard if needed.",
      );
    } else {
      const detail = cf?.message ?? cfError ?? "unknown error";
      toast.warning(
        `Removed from your account, but Cloudflare cleanup failed (${detail}). The hostname may still be active — remove it manually in your Cloudflare dashboard if needed.`,
      );
    }
    void load();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Domains</h2>
          <p className="text-sm text-muted-foreground">
            Connect a domain to serve your short links and bio pages from your
            own hostname.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add domain
        </Button>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>How this works</AlertTitle>
        <AlertDescription>
          Add your domain, prove it is yours with one DNS TXT record, then connect it. A
          domain that already has a website keeps it: only your short links are redirected.
        </AlertDescription>
      </Alert>

      <DefaultDomainCard />

      <Card className="premium-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Your domains</CardTitle>
          </div>
          <CardDescription>Domains connected to this account.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : domains.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/60 py-12 text-center">
              <Globe className="mb-3 h-10 w-10 text-muted-foreground" aria-hidden="true" />
              <h3 className="text-base font-medium">No domains yet</h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Connect a custom domain to serve short links and bio pages from
                your own hostname. We'll register it on Cloudflare for you and
                show you the DNS records to add at your registrar.
              </p>
              <Button className="mt-4" onClick={() => setAddOpen(true)}>
                <Plus className="mr-2 h-4 w-4" /> Add your first domain
              </Button>
            </div>
          ) : (
            <ul className="space-y-3">
              {domains.map((d) => (
                <li
                  key={d.id}
                  className="rounded-lg border border-border/60 bg-card/40 p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{d.domain}</span>
                        {d.is_primary && (
                          <Badge className="bg-primary/15 text-primary hover:bg-primary/15 border border-primary/30">
                            <Star className="mr-1 h-3 w-3" /> Primary
                          </Badge>
                        )}
                        {statusBadge(d.verification_status)}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Added {new Date(d.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!d.is_primary && d.verification_status === "verified" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void setPrimary(d.id)}
                        >
                          <Star className="mr-2 h-3.5 w-3.5" /> Set as primary
                        </Button>
                      )}
                      {d.verification_status !== "verified" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={checkingId === d.id}
                          onClick={() => void checkStatus(d)}
                        >
                          {checkingId === d.id ? (
                            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCcw className="mr-2 h-3.5 w-3.5" />
                          )}
                          Check status
                        </Button>
                      )}
                      {d.verification_status === "verified" && (
                        <Button asChild variant="ghost" size="sm">
                          <a
                            href={`https://${d.domain}`}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            <ExternalLink className="mr-2 h-3.5 w-3.5" /> Visit
                          </a>
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(d)}
                      >
                        <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={removingId === d.id}
                            className="text-destructive hover:text-destructive"
                          >
                            {removingId === d.id ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="mr-2 h-3.5 w-3.5" />
                            )}
                            Remove
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove {d.domain}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This removes the Custom Hostname from Cloudflare
                              and deletes it from your account. Any links or
                              bio pages assigned to it will fall back to the
                              default domain. Your DNS records at the registrar
                              are not touched. If Cloudflare cleanup isn't
                              possible (integration not configured or an API
                              error), the domain is still removed from your
                              account.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={(e) => {
                                e.preventDefault();
                                void remove(d);
                              }}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Remove
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Add domain dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a domain</DialogTitle>
            <DialogDescription>
              Use your own domain for short links. If it already has a website, the website
              keeps working.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="domain">Domain</Label>
              <Input
                id="domain"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="example.com"
                autoFocus
                autoComplete="off"
                spellCheck={false}
                disabled={adding}
              />
              <p className="text-xs text-muted-foreground">
                Enter the bare domain, without <code>https://</code> or a path.
              </p>
            </div>
            {isAdmin && (
              <label className="flex items-start gap-3 rounded-lg border border-border/60 p-3">
                <input
                  type="checkbox"
                  checked={hasWebsite}
                  onChange={(e) => setHasWebsite(e.target.checked)}
                  disabled={adding}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span className="space-y-1">
                  <span className="block text-sm font-medium">This domain already has a website</span>
                  <span className="block text-xs text-muted-foreground">
                    Keep the website as it is; connect it with our WordPress plugin or a
                    Cloudflare Worker.
                  </span>
                </span>
              </label>
            )}
            <div className="space-y-2">
              <Label htmlFor="new-custom-404">Custom 404 URL (optional)</Label>
              <Input
                id="new-custom-404"
                value={newCustom404}
                onChange={(e) => setNewCustom404(e.target.value)}
                placeholder="https://domain.co/404.html"
                autoComplete="off"
                spellCheck={false}
                disabled={adding}
              />
              <p className="text-xs text-muted-foreground">
                Visitors hitting an unknown short link on this domain will be
                redirected here instead of seeing the built-in not-found page.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-favicon">
                Favicon image (optional / 48×48px / .ico only)
              </Label>
              <div className="flex items-center gap-3">
                {newFaviconDataUrl && (
                  <img
                    src={newFaviconDataUrl}
                    alt="Favicon preview"
                    className="h-8 w-8 rounded border border-border/60 bg-card object-contain"
                  />
                )}
                <Input
                  id="new-favicon"
                  type="file"
                  accept=".ico,image/x-icon,image/vnd.microsoft.icon"
                  onChange={(e) =>
                    void handleFaviconFile(
                      e.target.files?.[0],
                      setNewFaviconDataUrl,
                    )
                  }
                  disabled={adding}
                  className="flex-1"
                />
                {newFaviconDataUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setNewFaviconDataUrl(null)}
                    aria-label="Clear favicon"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Max {Math.round(FAVICON_MAX_BYTES / 1024)}KB. Shown as the
                browser-tab icon when visitors browse links on this domain.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setAddOpen(false)}
                disabled={adding}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={adding || !newDomain.trim()}>
                {adding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Add domain
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <WebsiteDomainSetup
        setup={websiteSetup}
        checking={!!checkingId}
        onCheck={() => {
          const target = domains.find((x) => x.id === websiteSetup?.id);
          if (target) void checkStatus(target);
        }}
        onClose={() => setWebsiteSetup(null)}
      />

      {/* DNS instructions dialog */}
      <Dialog
        open={!!instructionsFor}
        onOpenChange={(open) => !open && setInstructionsFor(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>DNS setup for {instructionsFor?.domain}</DialogTitle>
            <DialogDescription>
              Add the records below at your DNS provider (Cloudflare, GoDaddy,
              Namecheap, etc.), then come back and click <strong>Check
              status</strong>.
            </DialogDescription>
          </DialogHeader>
          {instructionsFor && (
            <DnsInstructions
              domain={instructionsFor.domain}
              status={instructionsFor.status}
            />
          )}
          <DialogFooter>
            {instructionsFor && !instructionsFor.status.verified && (
              <Button
                variant="outline"
                onClick={async () => {
                  const target = domains.find(
                    (x) => x.domain === instructionsFor.domain,
                  );
                  if (target) await checkStatus(target);
                }}
                disabled={
                  !!checkingId &&
                  domains.some(
                    (x) => x.id === checkingId && x.domain === instructionsFor.domain,
                  )
                }
              >
                <RefreshCcw className="mr-2 h-4 w-4" /> Check status
              </Button>
            )}
            <Button onClick={() => setInstructionsFor(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit domain dialog */}
      <Dialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {editing?.domain}</DialogTitle>
            <DialogDescription>
              Update the custom 404 redirect and favicon for this domain. The
              domain name itself cannot be changed — remove and re-add if you
              need a different hostname.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-custom-404">Custom 404 URL (optional)</Label>
              <Input
                id="edit-custom-404"
                value={editCustom404}
                onChange={(e) => setEditCustom404(e.target.value)}
                placeholder="https://domain.co/404.html"
                autoComplete="off"
                spellCheck={false}
                disabled={savingEdit}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-favicon">
                Favicon image (optional / 48×48px / .ico only)
              </Label>
              <div className="flex items-center gap-3">
                {editFaviconDataUrl && (
                  <img
                    src={editFaviconDataUrl}
                    alt="Favicon preview"
                    className="h-8 w-8 rounded border border-border/60 bg-card object-contain"
                  />
                )}
                <Input
                  id="edit-favicon"
                  type="file"
                  accept=".ico,image/x-icon,image/vnd.microsoft.icon"
                  onChange={(e) =>
                    void handleFaviconFile(
                      e.target.files?.[0],
                      setEditFaviconDataUrl,
                    )
                  }
                  disabled={savingEdit}
                  className="flex-1"
                />
                {editFaviconDataUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setEditFaviconDataUrl(null)}
                    aria-label="Clear favicon"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Max {Math.round(FAVICON_MAX_BYTES / 1024)}KB.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditing(null)}
                disabled={savingEdit}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
