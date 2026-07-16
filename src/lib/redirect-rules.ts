// Shared option lists for the per-link redirect-rule targeting UI.
//
// OS_OPTIONS and BROWSER_OPTIONS values must match exactly what ua-parser-js
// returns from _shared/visitor-context.ts on the edge — that's the same value
// the resolve_link_redirect_rule RPC compares against. If you rename any of
// these, keep both sides in sync or existing rules will silently stop
// matching visitors they used to match.

export type RuleOption = { value: string; label: string };

// UA-parser-js os.name canonical values.
export const OS_OPTIONS: RuleOption[] = [
  { value: "Windows", label: "Windows" },
  { value: "Mac OS", label: "macOS" },
  { value: "iOS", label: "iOS" },
  { value: "Android", label: "Android" },
  { value: "Linux", label: "Linux" },
  { value: "Chrome OS", label: "Chrome OS" },
];

// UA-parser-js browser.name canonical values.
export const BROWSER_OPTIONS: RuleOption[] = [
  { value: "Chrome", label: "Chrome" },
  { value: "Safari", label: "Safari" },
  { value: "Mobile Safari", label: "Safari (Mobile)" },
  { value: "Firefox", label: "Firefox" },
  { value: "Edge", label: "Edge" },
  { value: "Opera", label: "Opera" },
  { value: "Samsung Internet", label: "Samsung Internet" },
  { value: "Chrome WebView", label: "Chrome WebView" },
];

// Common visitor-country list (matches values returned by ipwho.is, which is
// what the redirect edge fn stores in link_redirect_rules.target_country).
export const COUNTRY_OPTIONS: RuleOption[] = [
  { value: "United States", label: "United States" },
  { value: "United Kingdom", label: "United Kingdom" },
  { value: "Canada", label: "Canada" },
  { value: "Australia", label: "Australia" },
  { value: "Germany", label: "Germany" },
  { value: "France", label: "France" },
  { value: "Spain", label: "Spain" },
  { value: "Italy", label: "Italy" },
  { value: "Netherlands", label: "Netherlands" },
  { value: "Sweden", label: "Sweden" },
  { value: "Norway", label: "Norway" },
  { value: "Denmark", label: "Denmark" },
  { value: "Finland", label: "Finland" },
  { value: "Ireland", label: "Ireland" },
  { value: "Portugal", label: "Portugal" },
  { value: "Belgium", label: "Belgium" },
  { value: "Switzerland", label: "Switzerland" },
  { value: "Austria", label: "Austria" },
  { value: "Poland", label: "Poland" },
  { value: "Czechia", label: "Czechia" },
  { value: "Greece", label: "Greece" },
  { value: "Turkey", label: "Turkey" },
  { value: "Russia", label: "Russia" },
  { value: "Ukraine", label: "Ukraine" },
  { value: "Israel", label: "Israel" },
  { value: "United Arab Emirates", label: "United Arab Emirates" },
  { value: "Saudi Arabia", label: "Saudi Arabia" },
  { value: "Egypt", label: "Egypt" },
  { value: "South Africa", label: "South Africa" },
  { value: "Nigeria", label: "Nigeria" },
  { value: "Kenya", label: "Kenya" },
  { value: "India", label: "India" },
  { value: "Pakistan", label: "Pakistan" },
  { value: "Bangladesh", label: "Bangladesh" },
  { value: "Sri Lanka", label: "Sri Lanka" },
  { value: "Nepal", label: "Nepal" },
  { value: "China", label: "China" },
  { value: "Hong Kong", label: "Hong Kong" },
  { value: "Taiwan", label: "Taiwan" },
  { value: "Japan", label: "Japan" },
  { value: "South Korea", label: "South Korea" },
  { value: "Singapore", label: "Singapore" },
  { value: "Malaysia", label: "Malaysia" },
  { value: "Thailand", label: "Thailand" },
  { value: "Indonesia", label: "Indonesia" },
  { value: "Vietnam", label: "Vietnam" },
  { value: "Philippines", label: "Philippines" },
  { value: "Mexico", label: "Mexico" },
  { value: "Brazil", label: "Brazil" },
  { value: "Argentina", label: "Argentina" },
  { value: "Chile", label: "Chile" },
  { value: "Colombia", label: "Colombia" },
  { value: "Peru", label: "Peru" },
  { value: "New Zealand", label: "New Zealand" },
];

export type LinkRedirectRuleDraft = {
  id?: string;
  target_country: string | null;
  target_os: string | null;
  target_browser: string | null;
  redirect_url: string;
};

export function ruleSpecificity(r: LinkRedirectRuleDraft): number {
  return (
    (r.target_country ? 1 : 0) +
    (r.target_os ? 1 : 0) +
    (r.target_browser ? 1 : 0)
  );
}

export function describeRule(r: LinkRedirectRuleDraft): string {
  const parts: string[] = [];
  parts.push(r.target_country ?? "All countries");
  parts.push(r.target_os ?? "All OS");
  parts.push(r.target_browser ?? "All browsers");
  return parts.join(" · ");
}
