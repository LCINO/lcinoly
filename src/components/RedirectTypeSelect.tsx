import { Info, Signpost } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type RedirectType = "301" | "302";

export function activeInterstitialFeatures(opts: {
  password?: boolean;
  cloaking?: boolean;
  pixels?: boolean;
  rules?: boolean;
}): string[] {
  const out: string[] = [];
  if (opts.password) out.push("password protection");
  if (opts.cloaking) out.push("cloaking");
  if (opts.pixels) out.push("pixel tracking");
  if (opts.rules) out.push("custom redirect rules");
  return out;
}

function listPhrase(items: string[]): string {
  if (items.length === 1) return items[0]!;
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const OPTIONS: Array<{ value: RedirectType; label: string; hint: string }> = [
  {
    value: "302",
    label: "Temporary (302)",
    hint: "Best for regular short links — search engines won't transfer ranking to the destination, so you can change the destination later.",
  },
  {
    value: "301",
    label: "Permanent (301)",
    hint: "Use for permanent redirects — search engines treat this as final and pass SEO value to the destination.",
  },
];

export function RedirectTypeSelect({
  value,
  onChange,
  inactiveFeatures = [],
  idPrefix = "redirect-type",
}: {
  value: RedirectType;
  onChange: (v: RedirectType) => void;
  inactiveFeatures?: string[];
  idPrefix?: string;
}) {
  const selected = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0]!;
  return (
    <div className="space-y-2 rounded-lg border border-border/60 px-4 py-3">
      <div className="flex items-center gap-2">
        <Signpost className="h-4 w-4 text-muted-foreground" />
        <Label className="text-sm font-medium">Redirect Type</Label>
      </div>

      <div
        role="radiogroup"
        aria-label="Redirect type"
        className="grid grid-cols-2 gap-1 rounded-lg bg-muted/50 p-1"
      >
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            id={`${idPrefix}-${o.value}`}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            title={o.hint}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium transition-colors",
              value === o.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">{selected.hint}</p>

      {inactiveFeatures.length > 0 && (
        <p className="flex items-start gap-1.5 text-xs text-amber-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Redirect type doesn't apply when {listPhrase(inactiveFeatures)}{" "}
            {inactiveFeatures.length === 1 ? "is" : "are"} active — those links go through an
            intermediate page.
          </span>
        </p>
      )}
    </div>
  );
}
