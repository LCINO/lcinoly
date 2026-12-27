import { Globe, MapPin, Smartphone, type LucideIcon } from "lucide-react";

type Lane = {
  icon: LucideIcon;
  rule: string;
  target: string;
  path: string;
  delay: string;
  dot: string;
};

// One link at the left, three destinations at the right. Every lane is a rule
// a visitor can really set in Lcinoly.
const LANES: Lane[] = [
  {
    icon: Smartphone,
    rule: "On an iPhone",
    target: "App Store page",
    path: "M96 170 V56 a16 16 0 0 1 16 -16 H172",
    delay: "0s",
    dot: "var(--chart-1)",
  },
  {
    icon: MapPin,
    rule: "Visiting from Germany",
    target: "shop.de/winter",
    path: "M96 170 H172",
    delay: "0.9s",
    dot: "var(--chart-2)",
  },
  {
    icon: Globe,
    rule: "Everyone else",
    target: "shop.com/winter",
    path: "M96 170 V284 a16 16 0 0 0 16 16 H172",
    delay: "1.8s",
    dot: "var(--chart-4)",
  },
];

/** Hero illustration: one short link deciding where each visitor goes. */
export function RouteScene() {
  return (
    <div
      role="img"
      aria-label="Example: one short link sends iPhone visitors, visitors from Germany and everyone else to three different pages"
      className="relative [perspective:1400px]"
    >
      <div className="premium-card shadow-pop relative overflow-hidden rounded-3xl p-5 sm:p-7 lg:[transform:rotateY(-7deg)_rotateX(3deg)]">
        <div aria-hidden className="bg-grid mask-radial absolute inset-0 opacity-70" />

        <div className="relative">
          <p className="text-xs text-muted-foreground">Your link</p>
          <p className="mt-1.5 inline-flex max-w-full items-center gap-2 rounded-xl bg-ink px-4 py-3 font-mono text-base text-paper sm:text-xl">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
            <span className="truncate">
              yourname.com/<span className="text-[color:var(--coral-2)]">winter</span>
            </span>
          </p>
        </div>

        <div className="relative mt-2 grid grid-cols-[minmax(56px,32%)_1fr] sm:grid-cols-[38%_1fr]">
          <svg
            viewBox="0 0 184 340"
            preserveAspectRatio="none"
            aria-hidden
            className="h-[300px] w-full sm:h-[340px]"
          >
            <path
              d="M12 0 V154 a16 16 0 0 0 16 16 H96"
              fill="none"
              stroke="var(--border)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            {LANES.map((lane) => (
              <g key={lane.rule}>
                <path
                  d={lane.path}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={lane.path}
                  fill="none"
                  stroke={lane.dot}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="8 20"
                  vectorEffect="non-scaling-stroke"
                  className="animate-route-dash"
                  style={{ animationDelay: lane.delay }}
                />
              </g>
            ))}
          </svg>

          <div className="flex h-[300px] flex-col justify-between py-1 sm:h-[340px]">
            {LANES.map((lane, i) => (
              <div
                key={lane.rule}
                className="animate-rise-in flex items-center gap-3 rounded-2xl border border-border bg-background px-3.5 py-3 sm:px-4 sm:py-3.5"
                style={{ animationDelay: `${200 + i * 140}ms` }}
              >
                <lane.icon className="h-5 w-5 shrink-0" style={{ color: lane.dot }} />
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground sm:text-sm">
                    {lane.rule}
                  </span>
                  <span className="block truncate font-mono text-[13px] font-medium sm:text-[15px]">
                    {lane.target}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
