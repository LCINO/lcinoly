import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Copy, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createAnonymousLink } from "@/lib/anon-links";

/**
 * Homepage hero widget: lets a logged-out visitor create a real short link
 * without an account. The link is stored unclaimed and attached to their
 * account the moment they sign up.
 */
export function HeroQuickShorten() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [shortUrl, setShortUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; limit: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !url.trim()) return;
    setMessage(null);
    setShortUrl(null);
    setBusy(true);
    const withScheme = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    const result = await createAnonymousLink(withScheme);
    setBusy(false);

    if (!result.ok) {
      setMessage({ text: result.error, limit: !!result.rateLimited });
      return;
    }
    setShortUrl(`${window.location.origin}/${result.shortCode}`);
    setUrl("");
  };

  const handleCopy = async () => {
    if (!shortUrl) return;
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      toast.success("Short link copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy — select and copy the link instead.");
    }
  };

  return (
    <div className="mt-9 w-full max-w-xl">
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-2xl border border-input bg-card p-2 shadow-pop transition-shadow focus-within:border-primary focus-within:glow-ring"
      >
        <Link2 aria-hidden className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste a long link"
          aria-label="Link to shorten"
          inputMode="url"
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="lg" className="px-5 font-semibold" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          Shorten
        </Button>
      </form>

      {message && (
        <div
          className={`mt-3 rounded-lg border px-4 py-3 text-sm ${
            message.limit
              ? "border-primary/30 bg-primary/10 text-foreground"
              : "border-destructive/40 bg-destructive/10 text-foreground"
          }`}
        >
          {message.text}
          {message.limit && (
            <Link to="/signup" className="ml-2 font-medium text-primary hover:underline">
              Sign up free
            </Link>
          )}
        </div>
      )}

      {shortUrl && (
        <div className="premium-card mt-4 p-4 animate-rise-in">
          <p className="text-xs font-medium text-muted-foreground">Your short link is ready</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <a
              href={shortUrl}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate font-mono text-base font-medium text-primary hover:underline"
            >
              {shortUrl}
            </a>
            <Button variant="outline" size="sm" className="gap-2" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
            <span>
              <Link
                to="/signup"
                className="font-medium text-foreground underline underline-offset-4"
              >
                Sign up free
              </Link>{" "}
              to track clicks &amp; manage this link
              <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Unclaimed links are removed after 7 days.
          </p>
        </div>
      )}
    </div>
  );
}
