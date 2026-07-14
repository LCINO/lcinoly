import { useMemo, useState } from "react";
import { Check, Copy, Info } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Dialog that shows the conversion-tracking pixel snippet. Instructs the
 * user to embed it on the destination page reached AFTER the action they
 * want to track (thank-you / order confirmation / signup success), and to
 * populate `lc_cid` dynamically from the URL — {{CLICK_ID}} is a
 * placeholder, not a literal value.
 */
export function ConversionSnippetDialog({ open, onOpenChange }: Props) {
  const [copied, setCopied] = useState<"pixel" | "js" | null>(null);

  const trackUrl = useMemo(() => {
    const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    if (!base) return "https://<your-supabase-project>.supabase.co/functions/v1/track-conversion";
    return `${base.replace(/\/$/, "")}/functions/v1/track-conversion`;
  }, []);

  const pixelSnippet =
    `<img src="${trackUrl}?lc_cid={{CLICK_ID}}" width="1" height="1" style="display:none" alt="" />`;

  const jsSnippet =
`<script>
  (function () {
    var cid = new URLSearchParams(window.location.search).get("lc_cid");
    if (!cid) return;
    var img = new Image(1, 1);
    img.style.display = "none";
    img.src = "${trackUrl}?lc_cid=" + encodeURIComponent(cid);
    document.body.appendChild(img);
  })();
</script>`;

  const copy = async (text: string, which: "pixel" | "js") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied((c) => (c === which ? null : c)), 1500);
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[calc(100vw-2rem)] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Conversion tracking snippet</DialogTitle>
          <DialogDescription>
            Embed this on the page visitors land on AFTER completing the
            action you want to track — e.g. your order confirmation or
            signup success page.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 min-w-0">
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-foreground/90">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p>
                  <span className="font-medium">
                    {"{{CLICK_ID}}"} is a placeholder — not a literal value.
                  </span>{" "}
                  When someone clicks your short link, we append a unique
                  <code className="mx-1 rounded bg-muted px-1 py-0.5 text-[11px]">lc_cid</code>
                  query parameter to your destination URL. Read that value on
                  your success page and substitute it into the pixel URL.
                </p>
                <p className="mt-2">
                  Easiest option: drop in the JavaScript snippet below — it
                  reads <code className="mx-1 rounded bg-muted px-1 py-0.5 text-[11px]">lc_cid</code>
                  from the URL and fires the pixel automatically.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">Option 1 — JavaScript (recommended)</h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copy(jsSnippet, "js")}
              >
                {copied === "js" ? (
                  <>
                    <Check className="mr-2 h-3.5 w-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-3.5 w-3.5" /> Copy
                  </>
                )}
              </Button>
            </div>
            <pre className="max-h-56 w-full max-w-full overflow-x-auto overflow-y-auto rounded-lg border border-border/60 bg-muted/40 p-3 text-xs leading-relaxed">
              <code className="whitespace-pre">{jsSnippet}</code>
            </pre>

            <p className="text-xs text-muted-foreground">
              Paste this once anywhere in the <code>&lt;body&gt;</code> of
              your success page. It reads the <code>lc_cid</code> URL param
              and fires the pixel — no substitution required.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">Option 2 — Raw pixel</h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copy(pixelSnippet, "pixel")}
              >
                {copied === "pixel" ? (
                  <>
                    <Check className="mr-2 h-3.5 w-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-3.5 w-3.5" /> Copy
                  </>
                )}
              </Button>
            </div>
            <pre className="max-h-40 w-full max-w-full overflow-x-auto overflow-y-auto rounded-lg border border-border/60 bg-muted/40 p-3 text-xs leading-relaxed">
              <code className="whitespace-pre">{pixelSnippet}</code>
            </pre>

            <p className="text-xs text-muted-foreground">
              Use this only if you can substitute <code>{"{{CLICK_ID}}"}</code>
              server-side (e.g. templating engine) with the actual
              <code className="mx-1">lc_cid</code> value from the request URL.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
