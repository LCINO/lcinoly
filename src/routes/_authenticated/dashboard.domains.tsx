import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Globe, Loader2, Plus, Star, Trash2, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { toast } from "sonner";
import { DefaultDomainCard } from "@/components/DefaultDomainCard";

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
};

// Basic domain validation: labels of a-z0-9 (with hyphens), no scheme, no path
const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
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

function DomainsPage() {
  const { user } = useAuth();
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [adding, setAdding] = useState(false);

  async function load() {
    if (!user) return;
    const { data, error } = await supabase
      .from("custom_domains")
      .select("id, domain, is_primary, verification_status, created_at")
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

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const value = normalizeDomain(newDomain);
    if (!DOMAIN_RE.test(value)) {
      toast.error("Enter a valid domain like example.com");
      return;
    }
    setAdding(true);
    const { error } = await supabase.from("custom_domains").insert({
      user_id: user.id,
      domain: value,
      verification_status: "pending",
      is_primary: false,
    });
    setAdding(false);
    if (error) {
      if (error.code === "23505") {
        toast.error("That domain is already claimed");
      } else {
        toast.error(error.message || "Failed to add domain");
      }
      return;
    }
    toast.success("Domain added");
    setNewDomain("");
    setAddOpen(false);
    void load();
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

  async function markVerified(id: string) {
    const { error } = await supabase
      .from("custom_domains")
      .update({ verification_status: "verified" })
      .eq("id", id);
    if (error) {
      toast.error(error.message || "Failed to update");
      return;
    }
    toast.success("Marked as verified");
    void load();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("custom_domains").delete().eq("id", id);
    if (error) {
      toast.error(error.message || "Failed to remove");
      return;
    }
    toast.success("Domain removed");
    void load();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Domains</h2>
          <p className="text-sm text-muted-foreground">
            Track domains you've claimed so you can assign links and bio pages to them.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add domain
        </Button>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Two separate steps</AlertTitle>
        <AlertDescription>
          This page only records which domains you've claimed <em>inside the app</em> so links and
          bio pages can be scoped to them. To actually point a domain at this app (DNS, SSL), you
          must <strong>also</strong> connect it in your Vercel project's{" "}
          <strong>Settings → Domains</strong>, once the project is deployed there. These are two
          independent steps.
        </AlertDescription>
      </Alert>

      <DefaultDomainCard />



      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Your domains</CardTitle>
          </div>
          <CardDescription>Domains you've claimed for this account.</CardDescription>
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
                Claim a custom domain here so you can assign specific short links and bio pages to
                it. This is bookkeeping only — DNS is still set up separately in Vercel's project
                settings.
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
                      {!d.is_primary && (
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
                          onClick={() => void markVerified(d.id)}
                        >
                          <CheckCircle2 className="mr-2 h-3.5 w-3.5" /> Mark as verified
                        </Button>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                            <Trash2 className="mr-2 h-3.5 w-3.5" /> Remove
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove {d.domain}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Any links or bio pages assigned to this domain will fall back to the
                              default domain. This won't touch DNS in your Vercel project settings.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={(e) => {
                                e.preventDefault();
                                void remove(d.id);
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

                  <Accordion type="single" collapsible className="mt-2">
                    <AccordionItem value="verify" className="border-b-0">
                      <AccordionTrigger className="py-2 text-xs text-muted-foreground hover:no-underline">
                        Verification instructions
                      </AccordionTrigger>
                      <AccordionContent className="text-sm text-muted-foreground space-y-2">
                        <p>
                          Adding a domain here just records that you've claimed it inside the app —
                          it does <strong>not</strong> automatically verify DNS or provision SSL.
                        </p>
                        <ol className="list-decimal space-y-1 pl-5">
                          <li>
                            Open your Vercel project's <strong>Settings → Domains</strong> and
                            connect this same domain there. That's where DNS records and SSL are
                            actually handled.
                          </li>
                          <li>
                            Once DNS is live and the domain resolves to this app, come back here
                            and use <strong>Mark as verified</strong> to record that state.
                          </li>
                        </ol>
                        <p className="text-xs">
                          Automatic DNS verification isn't wired up yet — the status here is
                          manual.
                        </p>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a domain</DialogTitle>
            <DialogDescription>
              Record a domain you've claimed. You still need to connect it in your Vercel project's
              settings for DNS and SSL to work.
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
              />
              <p className="text-xs text-muted-foreground">
                Enter the bare domain, without <code>https://</code> or a path.
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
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
    </div>
  );
}
