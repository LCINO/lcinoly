import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Chrome,
  Folder,
  Globe2,
  Image as ImageIcon,
  Lock,
  Mail,
  Monitor,
  MousePointer2,
  Rss,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Youtube,
} from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { cn } from "@/lib/utils";

/**
 * Small motion drawings, one per feature. All data is illustrative. Each one is
 * complete at rest; see "motion-stage" in styles.css for when they play.
 */

function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium shadow-elegant",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <Pill className={cn("font-mono", className)}>{children}</Pill>;
}

const Hot = ({ children }: { children: ReactNode }) => (
  <span className="text-primary">{children}</span>
);

function Flow({ to }: { to: Array<{ y: number; color: string }> }) {
  return (
    <svg viewBox="0 0 60 100" className="h-24 w-14 shrink-0" fill="none">
      {to.map((t) => (
        <path
          key={t.y}
          d={`M0 50 C30 50 28 ${t.y} 60 ${t.y}`}
          stroke={t.color}
          strokeWidth="2"
          strokeLinecap="round"
          className="mv-dash"
        />
      ))}
    </svg>
  );
}

function Rows({ items }: { items: Array<[string, number]> }) {
  return (
    <div className="w-44 space-y-2.5">
      {items.map(([label, w], i) => (
        <div key={label} className="text-[11px] leading-4">
          <span className="flex justify-between">
            <span>{label}</span>
            <span className="tabular-nums text-muted-foreground">{w}%</span>
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
            <span
              className="mv-slide block h-full rounded-full bg-chart-2"
              style={{ width: `${w}%`, animationDelay: `${i * 0.2}s` }}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

const QR = ["1110111", "1010101", "1110111", "0001000", "1101011", "1010110", "1110101"].map(
  (r) => [...r],
);

export const MINI = {
  alias: (
    <div className="flex flex-col items-center gap-2">
      <Mono className="mv-pop gap-0">
        yourname.com/<Hot>sale</Hot>
      </Mono>
      <div className="flex gap-2">
        <Mono className="mv-pop text-[11px] [animation-delay:.3s]">/বই</Mono>
        <Mono className="mv-pop text-[11px] [animation-delay:.6s]">/🎧</Mono>
      </div>
    </div>
  ),
  qr: (
    <div className="mv-turn relative rounded-xl border border-border bg-white p-3 shadow-elegant">
      <svg viewBox="0 0 7 7" className="h-20 w-20">
        {QR.flatMap((row, y) =>
          row.map((on, x) =>
            on === "1" ? (
              <rect
                key={`${x}-${y}`}
                x={x + 0.06}
                y={y + 0.06}
                width=".88"
                height=".88"
                rx=".18"
                fill={x > 3 && y > 3 ? "var(--coral-1)" : "var(--ink)"}
              />
            ) : null,
          ),
        )}
      </svg>
      <span className="mv-scan absolute inset-x-2 top-1/2 h-0.5 rounded bg-primary" />
    </div>
  ),
  utm: (
    <div className="flex flex-wrap justify-center gap-2 px-4">
      {["source=youtube", "medium=video", "campaign=june"].map((t) => (
        <Mono key={t} className="mv-pop text-[11px]">
          {t}
        </Mono>
      ))}
    </div>
  ),
  preview: (
    <div className="mv-turn w-44 overflow-hidden rounded-xl border border-border bg-card shadow-elegant">
      <div className="flex h-14 items-center justify-center bg-[linear-gradient(120deg,var(--coral-1),var(--coral-3))]">
        <ImageIcon className="h-5 w-5 text-ink" />
      </div>
      <div className="space-y-1.5 p-2.5">
        <span className="block text-xs font-medium">Your title, your image</span>
        <span className="block h-1.5 w-3/4 rounded bg-foreground/15" />
      </div>
    </div>
  ),
  csv: (
    <div className="flex items-center gap-1">
      <Mono>links.csv</Mono>
      <Flow
        to={[
          { y: 18, color: "var(--chart-1)" },
          { y: 50, color: "var(--chart-2)" },
          { y: 82, color: "var(--chart-4)" },
        ]}
      />
      <div className="space-y-2">
        {["/a1", "/a2", "/a3"].map((t) => (
          <Mono key={t} className="flex py-1 text-[11px]">
            {t}
          </Mono>
        ))}
      </div>
    </div>
  ),
  ai: (
    <div className="flex flex-col items-center gap-2">
      <Pill className="mv-pop">
        <Sparkles className="h-3.5 w-3.5 text-primary" /> Winter sale, 40% off
      </Pill>
      <div className="flex gap-1.5">
        {["sale", "shop", "winter"].map((t, i) => (
          <span
            key={t}
            className="mv-pop rounded-md bg-chart-2/15 px-2 py-0.5 text-[11px] font-medium"
            style={{ animationDelay: `${0.3 + i * 0.2}s` }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  ),
  rules: (
    <div className="flex items-center gap-1">
      <Mono>/app</Mono>
      <Flow
        to={[
          { y: 18, color: "var(--chart-1)" },
          { y: 50, color: "var(--chart-2)" },
          { y: 82, color: "var(--chart-4)" },
        ]}
      />
      <div className="space-y-2">
        <Pill className="flex py-1 text-[11px]">
          <Smartphone className="h-3 w-3" /> iOS
        </Pill>
        <Pill className="flex py-1 text-[11px]">
          <Globe2 className="h-3 w-3" /> Germany
        </Pill>
        <Pill className="flex py-1 text-[11px]">
          <Chrome className="h-3 w-3" /> Chrome
        </Pill>
      </div>
    </div>
  ),
  backup: (
    <div className="space-y-2">
      <Pill className="flex text-muted-foreground line-through decoration-destructive">
        <AlertTriangle className="h-3.5 w-3.5 text-destructive" /> shop.com is down
      </Pill>
      <Pill className="mv-slide flex border-chart-2/50">
        <Check className="h-3.5 w-3.5 text-chart-2" /> Backup page opens
      </Pill>
    </div>
  ),
  schedule: (
    <div className="flex items-end gap-1.5">
      {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
        <span key={d} className="text-center text-[10px] text-muted-foreground">
          <span
            className={cn(
              "mb-1 flex h-12 w-8 items-center justify-center rounded-lg border border-border bg-card",
              i > 0 && i < 4 && "mv-pop border-transparent bg-primary text-primary-foreground",
            )}
            style={{ animationDelay: `${i * 0.2}s` }}
          >
            {i === 1 && <CalendarClock className="h-4 w-4" />}
          </span>
          {d}
        </span>
      ))}
    </div>
  ),
  redirect: (
    <div className="flex items-center gap-2 font-mono text-sm font-medium">
      <Pill className="mv-pop px-4 py-3 text-lg">301</Pill>
      <span className="font-sans text-xs text-muted-foreground">or</span>
      <Pill className="mv-pop px-4 py-3 text-lg text-primary [animation-delay:.6s]">302</Pill>
    </div>
  ),
  cloak: (
    <div className="w-48 overflow-hidden rounded-xl border border-border bg-card shadow-elegant">
      <div className="flex items-center gap-1.5 border-b border-border px-2.5 py-1.5 font-mono text-[10px]">
        <Lock className="h-2.5 w-2.5 text-success" /> yourname.com/deal
      </div>
      <div className="relative h-16 space-y-1.5 p-2.5">
        <span className="block h-1.5 w-2/3 rounded bg-foreground/15" />
        <span className="block h-1.5 w-1/2 rounded bg-foreground/10" />
        <span className="mv-pop absolute bottom-2 right-2 rounded-md bg-primary px-2 py-1 text-[10px] font-medium text-primary-foreground">
          Your banner
        </span>
      </div>
    </div>
  ),
  pixels: (
    <svg viewBox="0 0 160 96" className="h-24 w-40" fill="none">
      {[
        ["24", "22", "var(--chart-1)"],
        ["136", "22", "var(--chart-2)"],
        ["80", "82", "var(--chart-4)"],
      ].map(([x, y, c]) => (
        <g key={x}>
          <path d={`M80 46 L${x} ${y}`} stroke={c} strokeWidth="1.5" className="mv-dash" />
          <circle cx={x} cy={y} r="7" fill={c} />
        </g>
      ))}
      <circle
        cx="80"
        cy="46"
        r="10"
        stroke="var(--primary)"
        strokeWidth="1.5"
        className="mv-ping"
      />
      <circle cx="80" cy="46" r="9" fill="var(--foreground)" />
    </svg>
  ),
  password: (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 shadow-elegant">
      <Lock className="h-4 w-4 text-primary" />
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="mv-pop h-2.5 w-2.5 rounded-full bg-foreground"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  ),
  safety: (
    <div className="relative flex h-24 w-24 items-center justify-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0" fill="none">
        <circle
          cx="50"
          cy="50"
          r="42"
          stroke="var(--success)"
          strokeWidth="1.5"
          strokeDasharray="6 8"
          className="mv-spin"
        />
      </svg>
      <ShieldCheck className="mv-pop h-10 w-10 text-success" />
    </div>
  ),
  folders: (
    <div className="space-y-2">
      <Pill className="mv-slide flex">
        <Folder className="h-3.5 w-3.5 text-primary" /> YouTube
      </Pill>
      <Pill className="mv-slide flex [animation-delay:.3s]">
        <Folder className="h-3.5 w-3.5 text-chart-2" /> Client: Nord Café
      </Pill>
    </div>
  ),
  live: (
    <div className="w-44 space-y-1.5 text-[11px]">
      {["Berlin, phone", "Dhaka, desktop", "Toronto, tablet"].map((t, i) => (
        <div
          key={t}
          className="mv-slide flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5"
          style={{ animationDelay: `${i * 0.25}s` }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {t}
        </div>
      ))}
    </div>
  ),
  chart: (
    <div className="flex h-20 items-end gap-1.5 border-b border-border">
      {[34, 52, 44, 68, 60, 84, 74, 100].map((h, i) => (
        <span
          key={i}
          className={cn("mv-grow w-3.5 rounded-t", i === 7 ? "bg-chart-1" : "bg-chart-1/40")}
          style={{ height: `${h}%`, animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </div>
  ),
  map: (
    <svg viewBox="0 0 180 96" className="h-24 w-44">
      {Array.from({ length: 8 }).flatMap((_, y) =>
        Array.from({ length: 17 }).map((_, x) => {
          const land =
            (x < 6 && y < 4 && x + y > 1) ||
            (x > 2 && x < 6 && y >= 4 && x + y < 11) ||
            (x > 6 && x < 15 && y < 4) ||
            (x > 7 && x < 11 && y >= 4 && y < 7) ||
            (x > 13 && y > 4 && y < 7);
          return land ? (
            <circle
              key={`${x}-${y}`}
              cx={x * 10 + 10}
              cy={y * 11 + 9}
              r="2.2"
              fill="var(--foreground)"
              opacity=".22"
            />
          ) : null;
        }),
      )}
      {[
        [90, 20, "var(--chart-1)"],
        [130, 42, "var(--chart-2)"],
        [40, 31, "var(--chart-4)"],
      ].map(([x, y, c], i) => (
        <g key={i}>
          <circle
            cx={x}
            cy={y}
            r="5"
            fill={c as string}
            className="mv-ping"
            style={{ animationDelay: `${i * 0.5}s` }}
          />
          <circle cx={x} cy={y} r="4" fill={c as string} />
        </g>
      ))}
    </svg>
  ),
  devices: (
    <div className="flex items-end gap-4 text-foreground/80">
      <Monitor className="mv-pop h-14 w-14" strokeWidth={1.25} />
      <Tablet className="mv-pop h-10 w-10 [animation-delay:.25s]" strokeWidth={1.25} />
      <Smartphone className="mv-pop h-8 w-8 text-primary [animation-delay:.5s]" strokeWidth={1.5} />
    </div>
  ),
  channels: (
    <Rows
      items={[
        ["Social", 74],
        ["Search", 48],
        ["Direct", 29],
      ]}
    />
  ),
  conversions: (
    <div className="flex flex-col items-center gap-1.5 text-[11px] font-medium">
      <span className="mv-grow flex h-7 w-44 items-center justify-center rounded-lg bg-chart-1/25">
        Clicked
      </span>
      <span className="mv-grow flex h-7 w-28 items-center justify-center rounded-lg bg-chart-1/50 [animation-delay:.2s]">
        Signed up
      </span>
      <span className="mv-grow flex h-7 w-16 items-center justify-center rounded-lg bg-primary text-primary-foreground [animation-delay:.4s]">
        Paid
      </span>
    </div>
  ),
  widgets: (
    <div className="grid w-44 grid-cols-3 gap-2">
      <span className="mv-pop col-span-2 h-10 rounded-lg bg-chart-1/60" />
      <span className="mv-pop h-10 rounded-lg bg-chart-2/50 [animation-delay:.2s]" />
      <span className="mv-pop h-10 rounded-lg bg-foreground/12 [animation-delay:.4s]" />
      <span className="mv-pop col-span-2 h-10 rounded-lg bg-chart-4/50 [animation-delay:.6s]" />
    </div>
  ),
  summary: (
    <div className="w-48 rounded-xl border border-border bg-card p-3 text-[11px] leading-4 shadow-elegant">
      <Sparkles className="mv-pop mb-1.5 h-3.5 w-3.5 text-primary" />
      Phones brought most clicks this week, led by Germany.
    </div>
  ),
  layouts: (
    <div className="flex gap-2.5">
      {["var(--coral-3)", "var(--chart-2)", "var(--ink)"].map((bg, i) => (
        <span
          key={bg}
          className="mv-turn flex h-24 w-14 flex-col items-center gap-1.5 rounded-xl border border-border p-2 pt-3"
          style={{ background: bg, animationDelay: `${i * 0.3}s` }}
        >
          <span className="h-4 w-4 rounded-full bg-white/90" />
          {[0, 1, 2].map((n) => (
            <span key={n} className="h-2 w-full rounded bg-white/70" />
          ))}
        </span>
      ))}
    </div>
  ),
  blocks: (
    <div className="grid w-44 grid-cols-2 gap-2 text-[11px] font-medium">
      {["Gallery", "Map", "Donations", "Embeds"].map((t, i) => (
        <span
          key={t}
          className="mv-pop rounded-lg border border-border bg-card px-2.5 py-2"
          style={{ animationDelay: `${i * 0.2}s` }}
        >
          {t}
        </span>
      ))}
    </div>
  ),
  email: (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5 pl-3 text-xs shadow-elegant">
      <Mail className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">you@mail.com</span>
      <span className="mv-pop rounded-lg bg-primary px-2.5 py-1.5 font-medium text-primary-foreground">
        Subscribe
      </span>
    </div>
  ),
  feeds: (
    <div className="space-y-2">
      <Pill className="mv-slide flex">
        <Youtube className="h-3.5 w-3.5 text-primary" /> New video added
      </Pill>
      <Pill className="mv-slide flex [animation-delay:.35s]">
        <Rss className="h-3.5 w-3.5 text-chart-4" /> New post added
      </Pill>
    </div>
  ),
  theme: (
    <div className="flex items-center gap-3">
      <Sparkles className="mv-pop h-6 w-6 text-primary" />
      <div className="flex -space-x-2">
        {["var(--coral-1)", "var(--coral-3)", "var(--chart-2)", "var(--chart-3)"].map((c, i) => (
          <span
            key={c}
            className="mv-pop h-11 w-11 rounded-full border-2 border-card"
            style={{ background: c, animationDelay: `${i * 0.18}s` }}
          />
        ))}
      </div>
    </div>
  ),
  media: (
    <div className="flex gap-2">
      {["var(--chart-1)", "var(--chart-2)", "var(--chart-4)"].map((c, i) => (
        <span
          key={c}
          className="mv-pop flex h-16 w-14 items-end overflow-hidden rounded-lg border border-border bg-card"
          style={{ animationDelay: `${i * 0.2}s` }}
        >
          <svg viewBox="0 0 56 40" className="w-full">
            <path d="M0 40 L18 16 L32 30 L42 20 L56 40Z" fill={c} opacity=".75" />
          </svg>
        </span>
      ))}
    </div>
  ),
  domain: (
    <div className="w-48 space-y-1.5 font-mono text-[11px]">
      <div className="flex justify-between rounded-lg border border-border bg-card px-2.5 py-1.5">
        /about <span className="font-sans text-muted-foreground">your site</span>
      </div>
      <div className="mv-slide flex justify-between rounded-lg bg-primary px-2.5 py-1.5 text-primary-foreground">
        /podcast <span className="font-sans">short link</span>
      </div>
    </div>
  ),
  domains: (
    <div className="flex flex-col items-center gap-1.5">
      {["brand.com", "go.brand.com", "client.co"].map((d) => (
        <Mono key={d} className="mv-pop py-1 text-[11px]">
          <Globe2 className="h-3 w-3 text-primary" />
          {d}
        </Mono>
      ))}
    </div>
  ),
  mcp: (
    <div className="flex items-center gap-1">
      <Pill>
        <Sparkles className="h-3.5 w-3.5 text-primary" /> Assistant
      </Pill>
      <Flow
        to={[
          { y: 26, color: "var(--chart-1)" },
          { y: 74, color: "var(--chart-2)" },
        ]}
      />
      <div className="space-y-5 text-[11px]">
        <Mono className="flex py-1 text-[11px]">create</Mono>
        <Mono className="flex py-1 text-[11px]">stats</Mono>
      </div>
    </div>
  ),
  cli: (
    <div className="w-52 rounded-xl bg-ink p-3 font-mono text-[11px] leading-5 text-paper">
      <span className="text-[color:var(--coral-2)]">$</span> lcinoly create …
      <br />
      <span className="text-white/60">yourname.com/launch</span>
      <span className="mv-pop ml-1 inline-block h-3 w-1.5 translate-y-0.5 bg-[color:var(--coral-2)]" />
    </div>
  ),
  install: (
    <div className="relative">
      <LogoMark className="mv-turn h-20 w-20 drop-shadow-lg" />
      <MousePointer2 className="mv-pop absolute -bottom-2 -right-3 h-5 w-5 fill-foreground" />
    </div>
  ),
} satisfies Record<string, ReactNode>;

export type MiniId = keyof typeof MINI;

export function MiniVisual({
  id,
  play,
  className,
}: {
  id: MiniId;
  /** Always animate, instead of only while the card is hovered. */
  play?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-play={play || undefined}
      className={cn("relative overflow-hidden rounded-xl bg-muted/70", className)}
    >
      <div className="bg-grid absolute inset-0 opacity-60 [background-size:28px_28px]" />
      <div className="motion-stage relative flex h-full min-h-36 items-center justify-center p-4">
        {MINI[id]}
      </div>
    </div>
  );
}
