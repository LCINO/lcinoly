import { ArrowRight, Globe2, Monitor, Smartphone } from "lucide-react";

const RULES = [
  { icon: Smartphone, when: "iOS", then: "App Store" },
  { icon: Smartphone, when: "Android", then: "Google Play" },
  { icon: Globe2, when: "France, any device", then: "shop.fr/app" },
  { icon: Monitor, when: "Everyone else", then: "shop.com/app" },
];

/** Example rule list for one link. Illustrative. */
export function RulesVisual() {
  return (
    <div aria-hidden className="premium-card shadow-pop rounded-3xl p-5 sm:p-7">
      <p className="font-mono text-sm sm:text-base">
        yourname.com/<span className="text-primary">app</span>
      </p>
      <ul className="mt-5 space-y-2.5">
        {RULES.map((r, i) => (
          <li
            key={r.when}
            className="animate-rise-in grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-border bg-background px-3.5 py-3 text-sm"
            style={{ animationDelay: `${i * 130}ms` }}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <r.icon className="h-4 w-4 shrink-0 text-chart-2" />
              <span className="truncate">{r.when}</span>
            </span>
            <ArrowRight className="mv-slide h-4 w-4 text-primary" />
            <span className="truncate text-right font-mono text-[13px]">{r.then}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
