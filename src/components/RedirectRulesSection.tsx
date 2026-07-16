import { useState } from "react";
import { ChevronDown, ChevronRight, Route as RouteIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BROWSER_OPTIONS,
  COUNTRY_OPTIONS,
  OS_OPTIONS,
  describeRule,
  ruleSpecificity,
  type LinkRedirectRuleDraft,
} from "@/lib/redirect-rules";

const ANY = "__any__";

function normalizeUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const v = raw.trim();
  if (!v) return { ok: false, error: "Redirection URL is required" };
  if (!/^https?:\/\/.+/i.test(v)) return { ok: false, error: "Must start with http:// or https://" };
  try {
    new URL(v);
  } catch {
    return { ok: false, error: "Enter a valid URL" };
  }
  return { ok: true, url: v };
}

export function RedirectRulesEditor({
  open,
  setOpen,
  rules,
  onChange,
  idPrefix = "rules",
}: {
  open: boolean;
  setOpen: (v: boolean | ((p: boolean) => boolean)) => void;
  rules: LinkRedirectRuleDraft[];
  onChange: (next: LinkRedirectRuleDraft[]) => void;
  idPrefix?: string;
}) {
  const [country, setCountry] = useState<string>(ANY);
  const [os, setOs] = useState<string>(ANY);
  const [browser, setBrowser] = useState<string>(ANY);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleAdd = () => {
    setError(null);
    const parsed = normalizeUrl(url);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (country === ANY && os === ANY && browser === ANY) {
      setError("Pick at least one target (country, OS, or browser)");
      return;
    }
    const next: LinkRedirectRuleDraft = {
      target_country: country === ANY ? null : country,
      target_os: os === ANY ? null : os,
      target_browser: browser === ANY ? null : browser,
      redirect_url: parsed.url,
    };
    onChange([...rules, next]);
    setCountry(ANY);
    setOs(ANY);
    setBrowser(ANY);
    setUrl("");
  };

  // Show rules ordered most-specific first, matching evaluation order.
  const ordered = [...rules]
    .map((r, i) => ({ r, i }))
    .sort((a, b) => ruleSpecificity(b.r) - ruleSpecificity(a.r));

  return (
    <div className="rounded-lg border border-border/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <RouteIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Custom Redirections (optional)</span>
          {rules.length > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {rules.length} {rules.length === 1 ? "rule" : "rules"}
            </span>
          )}
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
      </button>
      {open && (
        <div className="space-y-4 border-t border-border/60 px-4 py-4">
          <p className="text-xs text-muted-foreground">
            Visitors matching a rule are sent to that rule's URL instead of the
            default destination. More specific rules (matching more conditions)
            take priority over broader ones.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-country`} className="text-xs">Target Country</Label>
              <Select value={country} onValueChange={setCountry}>
                <SelectTrigger id={`${idPrefix}-country`} className="h-10 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value={ANY}>All countries</SelectItem>
                  {COUNTRY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-os`} className="text-xs">Target OS</Label>
              <Select value={os} onValueChange={setOs}>
                <SelectTrigger id={`${idPrefix}-os`} className="h-10 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All OS</SelectItem>
                  {OS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-browser`} className="text-xs">Target Browser</Label>
              <Select value={browser} onValueChange={setBrowser}>
                <SelectTrigger id={`${idPrefix}-browser`} className="h-10 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All browsers</SelectItem>
                  {BROWSER_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-url`} className="text-xs">Redirection URL for this target</Label>
            <div className="flex gap-2">
              <Input
                id={`${idPrefix}-url`}
                type="url"
                placeholder="https://example.com/variant"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="h-10 rounded-lg"
                aria-invalid={!!error}
              />
              <Button type="button" onClick={handleAdd} className="h-10 shrink-0">
                Add Rule
              </Button>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          {ordered.length > 0 && (
            <ul className="divide-y divide-border/60 rounded-md border border-border/60">
              {ordered.map(({ r, i }) => (
                <li key={i} className="flex items-start justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-foreground">{describeRule(r)}</div>
                    <div className="truncate text-xs text-muted-foreground" title={r.redirect_url}>
                      → {r.redirect_url}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove rule"
                    className="h-8 w-8 shrink-0"
                    onClick={() => onChange(rules.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
