import { Check, Globe, ShieldCheck } from "lucide-react";
import { SiInstagram, SiSpotify, SiYoutube } from "react-icons/si";

/** Small, decorative product drawings for the landing page. All data is illustrative. */

export function DomainVisual() {
  const rows = [
    { path: "/", to: "Your website, unchanged", mine: false },
    { path: "/about", to: "Your website, unchanged", mine: false },
    { path: "/podcast", to: "Lcinoly short link", mine: true },
  ];
  return (
    <div aria-hidden className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 font-mono text-sm">
        <Globe className="h-4 w-4 text-[color:var(--coral-2)]" />
        yourname.com
        <span className="ml-auto inline-flex items-center gap-1 font-sans text-xs text-white/60">
          <Check className="h-3.5 w-3.5" /> Verified
        </span>
      </div>
      <ul className="divide-y divide-white/10">
        {rows.map((r) => (
          <li key={r.path} className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
            <span className="font-mono">{r.path}</span>
            <span
              className={
                r.mine
                  ? "rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground"
                  : "text-xs text-white/55"
              }
            >
              {r.to}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PhoneVisual() {
  const links = [
    { icon: SiYoutube, label: "Latest video" },
    { icon: SiSpotify, label: "Podcast, episode 12" },
    { icon: SiInstagram, label: "Behind the scenes" },
  ];
  return (
    <div
      aria-hidden
      className="mx-auto w-56 rounded-[2rem] border border-border bg-ink p-2 shadow-pop"
    >
      <div className="rounded-[1.55rem] bg-[oklch(0.93_0.03_60)] px-4 pb-6 pt-7 text-center text-ink">
        <div className="mx-auto h-14 w-14 rounded-full bg-[linear-gradient(135deg,var(--coral-1),var(--coral-3))]" />
        <p className="mt-3 text-sm font-semibold">Mira Lane</p>
        <p className="mt-0.5 text-xs opacity-65">Films, field notes and tea</p>
        <ul className="mt-4 space-y-2">
          {links.map((l) => (
            <li
              key={l.label}
              className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-left text-xs font-medium"
            >
              <l.icon className="h-3.5 w-3.5 shrink-0" />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AnalyticsVisual() {
  const bars = [30, 46, 38, 62, 54, 80, 68, 92, 74, 100];
  const places = [
    ["Germany", 82],
    ["United States", 64],
    ["Bangladesh", 41],
  ] as const;
  return (
    <div aria-hidden className="grid gap-6 sm:grid-cols-[1.2fr_1fr] sm:items-end">
      <div className="flex h-40 items-end gap-2 border-b border-border">
        {bars.map((h, i) => (
          <span
            key={i}
            className={`animate-bar-grow flex-1 rounded-t ${i === bars.length - 1 ? "bg-chart-1" : "bg-chart-1/35"}`}
            style={{ height: `${h}%`, animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
      <ul className="space-y-3.5 text-sm">
        {places.map(([name, w], i) => (
          <li key={name}>
            {name}
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
              <span
                className="animate-fill-x block h-full rounded-full bg-chart-2"
                style={{ width: `${w}%`, animationDelay: `${300 + i * 120}ms` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AgentVisual() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-2xl border border-border bg-ink p-5 font-mono text-[13px] leading-6 text-paper"
    >
      <p className="text-white/55">You</p>
      <p>Shorten this week&apos;s video link as /week-12 and tag it youtube.</p>
      <p className="mt-4 text-white/55">Your AI assistant</p>
      <p>
        <span className="text-[color:var(--coral-2)]">create_link</span> yourname.com/week-12
      </p>
      <p>
        Done. It is live and tracking.
        <span className="animate-pulse-dot ml-1 inline-block h-4 w-2 translate-y-0.5 bg-[color:var(--coral-2)]" />
      </p>
    </div>
  );
}

export function SafetyVisual() {
  return (
    <div aria-hidden className="space-y-2.5">
      {["Destination scanned", "Rate limits on", "Password and expiry ready"].map((t, i) => (
        <p
          key={t}
          className="animate-rise-in flex items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
          style={{ animationDelay: `${i * 120}ms` }}
        >
          <ShieldCheck className="h-4 w-4 text-success" />
          {t}
        </p>
      ))}
    </div>
  );
}
