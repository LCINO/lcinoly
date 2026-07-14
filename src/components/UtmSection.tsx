import { ChevronDown, ChevronRight, BarChart3 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { appendQueryParams, utmEntries, type UtmParams } from "@/lib/utm";

type UtmStrings = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
};

type Setters = {
  setUtmSource: (v: string) => void;
  setUtmMedium: (v: string) => void;
  setUtmCampaign: (v: string) => void;
  setUtmTerm: (v: string) => void;
  setUtmContent: (v: string) => void;
};

export function UtmSection({
  open,
  setOpen,
  baseUrl,
  utm,
  set,
  idPrefix = "utm",
}: {
  open: boolean;
  setOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  baseUrl: string;
  utm: UtmStrings;
  set: Setters;
  idPrefix?: string;
}) {
  const utmObj: UtmParams = {
    utm_source: utm.utm_source,
    utm_medium: utm.utm_medium,
    utm_campaign: utm.utm_campaign,
    utm_term: utm.utm_term,
    utm_content: utm.utm_content,
  };
  const filled = utmEntries(utmObj);
  const count = filled.length;
  const preview =
    baseUrl.trim().length > 0 && count > 0
      ? appendQueryParams(baseUrl.trim(), filled)
      : null;

  return (
    <div className="rounded-lg border border-border/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">UTM Parameters (optional)</span>
          {count > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {count} set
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
            UTM parameters are appended to the destination URL at redirect time.
            Empty fields are omitted.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-source`}>utm_source</Label>
              <Input
                id={`${idPrefix}-source`}
                value={utm.utm_source}
                onChange={(e) => set.setUtmSource(e.target.value)}
                placeholder="newsletter"
                className="h-10 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-medium`}>utm_medium</Label>
              <Input
                id={`${idPrefix}-medium`}
                value={utm.utm_medium}
                onChange={(e) => set.setUtmMedium(e.target.value)}
                placeholder="email"
                className="h-10 rounded-lg"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`${idPrefix}-campaign`}>utm_campaign</Label>
              <Input
                id={`${idPrefix}-campaign`}
                value={utm.utm_campaign}
                onChange={(e) => set.setUtmCampaign(e.target.value)}
                placeholder="summer_sale"
                className="h-10 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-term`}>utm_term</Label>
              <Input
                id={`${idPrefix}-term`}
                value={utm.utm_term}
                onChange={(e) => set.setUtmTerm(e.target.value)}
                placeholder="running+shoes"
                className="h-10 rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-content`}>utm_content</Label>
              <Input
                id={`${idPrefix}-content`}
                value={utm.utm_content}
                onChange={(e) => set.setUtmContent(e.target.value)}
                placeholder="hero_cta"
                className="h-10 rounded-lg"
              />
            </div>
          </div>
          <div className="rounded-md border border-primary/20 bg-primary/5 px-3 py-2">
            <div className="text-[10px] font-medium uppercase tracking-wider text-primary/80">
              Redirect preview
            </div>
            <div className="mt-1 break-all font-mono text-xs text-foreground">
              {preview
                ? preview
                : baseUrl.trim().length === 0
                  ? "Enter a destination URL above to see the final redirect."
                  : baseUrl.trim()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
