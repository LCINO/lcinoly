import {
  BarChart3,
  Bot,
  FolderOpen,
  Gauge,
  Globe,
  HardDrive,
  Home,
  LayoutGrid,
  Link2,
  Plug,
  Settings,
  Smartphone,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavEntry = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** "exact" only highlights on the page itself, "prefix" on its children too. */
  match: "exact" | "prefix";
};

export type NavGroup = { label: string; items: NavEntry[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Create",
    items: [
      { label: "Home", to: "/dashboard", icon: Home, match: "exact" },
      { label: "Links", to: "/dashboard/links", icon: Link2, match: "prefix" },
      { label: "Bio pages", to: "/dashboard/bio", icon: UserRound, match: "prefix" },
      { label: "Media", to: "/dashboard/media", icon: FolderOpen, match: "prefix" },
    ],
  },
  {
    label: "Measure",
    items: [
      { label: "Analytics", to: "/dashboard/analytics", icon: BarChart3, match: "exact" },
      { label: "Custom dashboard", to: "/dashboard/custom", icon: LayoutGrid, match: "prefix" },
    ],
  },
  {
    label: "Set up",
    items: [
      { label: "Domains", to: "/dashboard/domains", icon: Globe, match: "prefix" },
      { label: "AI & CLI", to: "/dashboard/connect", icon: Bot, match: "exact" },
      { label: "Settings", to: "/dashboard/settings", icon: Settings, match: "exact" },
    ],
  },
];

export const ADMIN_GROUP: NavGroup = {
  label: "Admin",
  items: [
    { label: "Rate limits", to: "/dashboard/admin/rate-limits", icon: Gauge, match: "prefix" },
    { label: "Roles", to: "/dashboard/admin/roles", icon: Users, match: "prefix" },
    { label: "PWA analytics", to: "/dashboard/admin/pwa", icon: Smartphone, match: "prefix" },
    { label: "Integrations", to: "/dashboard/admin/integrations", icon: Plug, match: "prefix" },
    { label: "AI providers", to: "/dashboard/admin/ai-providers", icon: Sparkles, match: "prefix" },
    { label: "Media limits", to: "/dashboard/admin/media", icon: HardDrive, match: "prefix" },
  ],
};

export function isActive(entry: NavEntry, pathname: string): boolean {
  if (pathname === entry.to) return true;
  return entry.match === "prefix" && pathname.startsWith(`${entry.to}/`);
}

export function pageTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/create")) return "New link";
  const all = [...NAV_GROUPS.flatMap((g) => g.items), ...ADMIN_GROUP.items];
  return all.find((entry) => isActive(entry, pathname))?.label ?? "Home";
}
