import { CheckCircle2, Circle, Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import workerSource from "../../scripts/domain-router-worker.js?raw";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { txtName, txtValue, type WebsiteDomainCheck } from "@/lib/website-domain";

export type WebsiteSetup = {
  id: string;
  domain: string;
  check: WebsiteDomainCheck | null;
};

const copy = (text: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast.success("Copied"),
    () => toast.error("Failed to copy"),
  );

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2">
      <span className="w-12 shrink-0 text-xs text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 break-all text-xs">{value}</code>
      <Button variant="ghost" size="icon" aria-label={`Copy ${label}`} onClick={() => copy(value)}>
        <Copy className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

function Step({ done, title }: { done?: boolean; title: string }) {
  const Icon = done ? CheckCircle2 : Circle;
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold">
      <Icon className={`h-4 w-4 ${done ? "text-emerald-500" : "text-muted-foreground"}`} />
      {title}
    </h3>
  );
}

export function WebsiteDomainSetup({
  setup,
  checking,
  onCheck,
  onClose,
}: {
  setup: WebsiteSetup | null;
  checking: boolean;
  onCheck: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!setup} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Connect {setup?.domain}</DialogTitle>
          <DialogDescription>
            Your website stays as it is. Only addresses that match a short link or bio page are
            redirected.
          </DialogDescription>
        </DialogHeader>
        {setup && (
          <div className="space-y-6">
            <section className="space-y-2">
              <Step done={setup.check?.dns} title="1. Prove the domain is yours" />
              <p className="text-sm text-muted-foreground">
                Add this TXT record where your DNS is managed. It does not affect your website.
              </p>
              <CopyRow label="Name" value={txtName(setup.domain)} />
              <CopyRow label="Value" value={txtValue(setup.id)} />
            </section>

            <section className="space-y-3">
              <Step done={setup.check?.connected} title="2. Connect your website" />
              <Tabs defaultValue="wordpress">
                <TabsList>
                  <TabsTrigger value="wordpress">WordPress</TabsTrigger>
                  <TabsTrigger value="cloudflare">Cloudflare (any website)</TabsTrigger>
                </TabsList>
                <TabsContent value="wordpress" className="space-y-3 text-sm">
                  <Button asChild variant="outline" size="sm">
                    <a href="/downloads/lcinoly-links.zip" download>
                      <Download className="h-4 w-4" /> Download plugin
                    </a>
                  </Button>
                  <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
                    <li>WordPress admin → Plugins → Add New → Upload Plugin.</li>
                    <li>Choose the file, then Install and Activate.</li>
                    <li>Settings → Permalinks must not be “Plain”.</li>
                  </ol>
                </TabsContent>
                <TabsContent value="cloudflare" className="space-y-3 text-sm">
                  <Button variant="outline" size="sm" onClick={() => copy(workerSource)}>
                    <Copy className="h-4 w-4" /> Copy Worker script
                  </Button>
                  <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
                    <li>Your domain must be on Cloudflare with a proxied (orange) DNS record.</li>
                    <li>Workers & Pages → Create Worker → paste the script → Deploy.</li>
                    <li>
                      Worker → Settings → Domains & Routes → Add Route:{" "}
                      <code>{setup.domain}/*</code>, fail open.
                    </li>
                    <li>Do not give a link the same name as a page of your website.</li>
                  </ol>
                </TabsContent>
              </Tabs>
            </section>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onCheck} disabled={checking}>
            {checking && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
