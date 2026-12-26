import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { maybeLogInstalledVisit } from "@/lib/pwa-tracking";
import {
  Bot,
  BarChart3,
  Contact,
  FolderOpen,
  Globe,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useProfile } from "@/hooks/use-profile";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV = [
  { label: "Dashboard", to: "/dashboard" as const, icon: LayoutDashboard, match: "exact" as const },
  { label: "Links", to: "/dashboard/links" as const, icon: Link2, match: "prefix" as const },
  { label: "Bio Page", to: "/dashboard/bio" as const, icon: Contact, match: "prefix" as const },
  { label: "Media", to: "/dashboard/media" as const, icon: FolderOpen, match: "prefix" as const },
  { label: "Analytics", to: "/dashboard/analytics" as const, icon: BarChart3, match: "exact" as const },
  { label: "Custom Dashboard", to: "/dashboard/custom" as const, icon: LayoutDashboard, match: "prefix" as const },
  { label: "Domains", to: "/dashboard/domains" as const, icon: Globe, match: "prefix" as const },
  { label: "AI & CLI", to: "/dashboard/connect" as const, icon: Bot, match: "exact" as const },
  { label: "Settings", to: "/dashboard/settings" as const, icon: Settings, match: "exact" as const },
];

const ADMIN_NAV: Array<{
  label: string;
  to:
    | "/dashboard/admin/rate-limits"
    | "/dashboard/admin/roles"
    | "/dashboard/admin/pwa"
    | "/dashboard/admin/integrations"
    | "/dashboard/admin/ai-providers"
    | "/dashboard/admin/media";
  icon: typeof ShieldCheck;
  match: "exact" | "prefix";
}> = [
  {
    label: "Rate limits",
    to: "/dashboard/admin/rate-limits",
    icon: ShieldCheck,
    match: "prefix",
  },
  {
    label: "Roles",
    to: "/dashboard/admin/roles",
    icon: Users,
    match: "prefix",
  },
  {
    label: "PWA analytics",
    to: "/dashboard/admin/pwa",
    icon: Sparkles,
    match: "prefix",
  },
  {
    label: "Integrations",
    to: "/dashboard/admin/integrations",
    icon: Zap,
    match: "prefix",
  },
  {
    label: "AI providers",
    to: "/dashboard/admin/ai-providers",
    icon: Sparkles,
    match: "prefix",
  },
  {
    label: "Media limits",
    to: "/dashboard/admin/media",
    icon: FolderOpen,
    match: "prefix",
  },
];

function pageTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/analytics")) return "Analytics";
  if (pathname.startsWith("/dashboard/custom")) return "Custom Dashboard";
  if (pathname.startsWith("/dashboard/links")) return "Links";
  if (pathname.startsWith("/dashboard/bio")) return "Bio Page";
  if (pathname.startsWith("/dashboard/media")) return "Media";
  if (pathname.startsWith("/dashboard/domains")) return "Domains";
  if (pathname.startsWith("/dashboard/connect")) return "AI & CLI";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  if (pathname.startsWith("/dashboard/admin/media")) return "Media limits";
  return "Dashboard";
}

function NavItem({
  to,
  onNavigate,
  active,
  Icon,
  label,
}: {
  to: string;
  onNavigate?: () => void;
  active: boolean;
  Icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <Link
      to={to as "/dashboard"}
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-300",
        active
          ? "text-sidebar-foreground"
          : "text-sidebar-foreground/70 hover:text-sidebar-foreground",
      )}
    >
      {active && (
        <>
          <span
            aria-hidden
            className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary/90 to-primary-glow/80 shadow-[0_8px_30px_-8px_var(--primary-glow)] transition-all"
          />
          <span
            aria-hidden
            className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-white"
          />
        </>
      )}
      {!active && (
        <span
          aria-hidden
          className="absolute inset-0 rounded-xl bg-transparent group-hover:bg-sidebar-foreground/[0.05] transition-colors"
        />
      )}
      <span
        className={cn(
          "relative flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-300",
          active
            ? "bg-sidebar-foreground/15 shadow-inner"
            : "bg-sidebar-foreground/[0.04] group-hover:bg-sidebar-foreground/10 group-hover:scale-110 group-hover:-rotate-3",
        )}
      >
        <Icon className={cn("h-[16px] w-[16px]", active ? "text-sidebar-foreground" : "text-sidebar-foreground/80 group-hover:text-sidebar-foreground")} />
      </span>
      <span className="relative">{label}</span>
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const { data: profile } = useProfile();
  const displayName = profile?.display_name?.trim() || user?.email || "User";
  const avatarUrl = profile?.avatar_url || undefined;
  const initial = (profile?.display_name?.trim()?.[0] || user?.email?.[0] || "U").toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login", replace: true });
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[color:var(--sidebar)] text-sidebar-foreground">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{ backgroundImage: "var(--gradient-mesh)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-white/10 to-transparent"
      />

      <div className="relative flex h-16 items-center gap-3 px-6 border-b border-sidebar-border">
        <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-glow shadow-[0_8px_24px_-6px_var(--primary-glow)]">
          <Link2 className="h-4 w-4 text-white" />
          <span aria-hidden className="absolute inset-0 rounded-xl ring-1 ring-sidebar-foreground/20" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-[15px] font-semibold tracking-tight text-sidebar-foreground">Lcinoly</span>
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-sidebar-foreground/60">
            Premium Suite
          </span>
        </div>
      </div>

      <nav className="relative flex-1 overflow-y-auto px-4 py-6">
        <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/50">
          Menu
        </p>
        <ul className="space-y-1">
          {NAV.map((item, i) => {
            const active =
              item.match === "exact"
                ? pathname === item.to
                : pathname === item.to || pathname.startsWith(item.to + "/");
            return (
              <li key={`${item.label}-${i}`}>
                <NavItem
                  to={item.to}
                  onNavigate={onNavigate}
                  active={active}
                  Icon={item.icon}
                  label={item.label}
                />
              </li>
            );
          })}
        </ul>

        {isAdmin ? (
          <>
            <p className="mb-3 mt-6 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/50">
              Admin
            </p>
            <ul className="space-y-1">
              {ADMIN_NAV.map((item, i) => {
                const active =
                  item.match === "exact"
                    ? pathname === item.to
                    : pathname === item.to || pathname.startsWith(item.to + "/");
                return (
                  <li key={`${item.label}-${i}`}>
                    <NavItem
                      to={item.to}
                      onNavigate={onNavigate}
                      active={active}
                      Icon={item.icon}
                      label={item.label}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        {/* Upgrade to Pro */}
        <div className="mt-6 px-1">
          <div className="group relative overflow-hidden rounded-2xl border border-sidebar-border bg-gradient-to-br from-primary/30 via-primary/10 to-transparent p-4 shadow-[0_20px_40px_-20px_var(--primary-glow)] transition-all hover:border-sidebar-border hover:-translate-y-0.5">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-1 opacity-0 blur-xl transition-opacity duration-500 group-hover:opacity-100"
              style={{ background: "var(--gradient-primary)" }}
            />
            <div className="relative">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-glow shadow-inner">
                  <Sparkles className="h-3.5 w-3.5 text-white" />
                </span>
                <span className="text-sm font-semibold text-sidebar-foreground">Upgrade to Pro</span>
              </div>
              <p className="mt-2 text-[12px] leading-snug text-sidebar-foreground/70">
                Unlock unlimited links, advanced analytics & priority support.
              </p>
              <Link
                to="/dashboard/settings"
                onClick={onNavigate}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white text-primary-foreground px-3 py-1.5 text-xs font-semibold shadow-lg transition-transform hover:scale-[1.02]"
                style={{ color: "oklch(0.2 0.04 266)" }}
              >
                <Zap className="h-3.5 w-3.5" />
                Upgrade now
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="relative border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-sidebar-foreground/10">
          <Avatar className="h-9 w-9 ring-2 ring-sidebar-border">
            <AvatarImage src={avatarUrl} alt={displayName} />
            <AvatarFallback className="bg-gradient-to-br from-primary to-primary-glow text-white text-sm font-semibold">
              {initial}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-sidebar-foreground">{displayName}</p>
            <p className="truncate text-[11px] text-sidebar-foreground/50">{profile?.display_name ? user?.email : "Free plan"}</p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 shrink-0 text-sidebar-foreground/70 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
            aria-label="Log out"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: profile } = useProfile();
  const avatarUrl = profile?.avatar_url || undefined;
  const initial = (profile?.display_name?.trim()?.[0] || user?.email?.[0] || "U").toUpperCase();

  useEffect(() => {
    if (user) void maybeLogInstalledVisit();
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login", replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Ambient background wash */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{ backgroundImage: "var(--gradient-mesh)" }}
      />

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[268px] md:block">
        <SidebarContent />
      </aside>

      <div className="relative md:pl-[268px]">
        {/* Top utility bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-sidebar-border bg-background/60 px-4 backdrop-blur-xl sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden text-sidebar-foreground/80 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[268px] border-sidebar-border p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="flex flex-col leading-tight">
            <h1 className="text-lg font-semibold tracking-tight">{pageTitle(pathname)}</h1>
            <span className="hidden text-[11px] font-medium text-sidebar-foreground/50 sm:block">
              Welcome back — here's what's happening today.
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-sidebar-border bg-sidebar-foreground/[0.04] px-3 py-1 text-[11px] font-medium text-sidebar-foreground/80">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
                <span className="relative rounded-full bg-emerald-400 h-1.5 w-1.5" />
              </span>
              All systems normal
            </span>
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-9 w-9 rounded-full p-0 ring-2 ring-sidebar-border hover:ring-primary/50 transition-all"
                  aria-label="Account"
                >
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={avatarUrl} alt={profile?.display_name ?? user?.email ?? "Account"} />
                    <AvatarFallback className="bg-gradient-to-br from-primary to-primary-glow text-white text-sm font-semibold">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">{user?.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="relative">{children}</main>
      </div>
    </div>
  );
}
