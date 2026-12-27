import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { maybeLogInstalledVisit } from "@/lib/pwa-tracking";
import { BarChart3, Home, Link2, LogOut, Menu, Plus, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useProfile } from "@/hooks/use-profile";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandMenu } from "@/components/CommandMenu";
import { Logo } from "@/components/Logo";
import { ADMIN_GROUP, NAV_GROUPS, isActive, pageTitle, type NavEntry } from "@/lib/nav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function useAccount() {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const name = profile?.display_name?.trim() || user?.email || "User";
  return {
    user,
    name,
    email: user?.email,
    avatarUrl: profile?.avatar_url || undefined,
    initial: (name[0] || "U").toUpperCase(),
    handleSignOut: async () => {
      await signOut();
      navigate({ to: "/login", replace: true });
    },
  };
}

function AccountAvatar({
  account,
  className,
}: {
  account: ReturnType<typeof useAccount>;
  className?: string;
}) {
  return (
    <Avatar className={cn("h-9 w-9", className)}>
      <AvatarImage src={account.avatarUrl} alt={account.name} />
      <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">
        {account.initial}
      </AvatarFallback>
    </Avatar>
  );
}

function NavItem({
  entry,
  active,
  onNavigate,
}: {
  entry: NavEntry;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = entry.icon;
  return (
    <Link
      to={entry.to as "/dashboard"}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-9 items-center gap-3 rounded-lg px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground/65 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
      )}
    >
      <Icon
        className={cn("icon-nudge h-4 w-4 shrink-0", active && "text-[color:var(--coral-2)]")}
      />
      <span className="flex-1 truncate">{entry.label}</span>
      {active && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />}
    </Link>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdmin = useIsAdmin();
  const account = useAccount();
  const groups = isAdmin ? [...NAV_GROUPS, ADMIN_GROUP] : NAV_GROUPS;

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="px-5 pb-5 pt-5">
        <Link to="/dashboard" onClick={onNavigate} aria-label="Lcinoly home">
          <Logo byline animated />
        </Link>
      </div>

      <div className="px-4 pb-4">
        <Button asChild className="h-10 w-full justify-start gap-2.5 px-3 font-semibold">
          <Link to="/dashboard/create" onClick={onNavigate}>
            <Plus /> New link
          </Link>
        </Button>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-4 pb-6 pt-1">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-xs text-sidebar-foreground/45">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((entry) => (
                <li key={entry.to}>
                  <NavItem
                    entry={entry}
                    active={isActive(entry, pathname)}
                    onNavigate={onNavigate}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-3 border-t border-sidebar-border px-4 py-3.5">
        <AccountAvatar account={account} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{account.name}</p>
          <p className="truncate text-xs text-sidebar-foreground/55">
            {account.name === account.email ? "Free plan" : account.email}
          </p>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          aria-label="Log out"
          onClick={account.handleSignOut}
        >
          <LogOut />
        </Button>
      </div>
    </div>
  );
}

function DockItem({
  to,
  label,
  active,
  children,
}: {
  to: string;
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to as "/dashboard"}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center gap-1 py-2 text-[11px] [&_svg]:h-5 [&_svg]:w-5",
        active ? "font-medium text-foreground [&_svg]:text-primary" : "text-muted-foreground",
      )}
    >
      {children}
      {label}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const account = useAccount();
  const { user } = account;
  const title = pageTitle(pathname);

  useEffect(() => {
    if (user) void maybeLogInstalledVisit();
  }, [user]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border md:block">
        <SidebarContent />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-[272px] border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="md:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <p className="truncate text-sm font-medium">{title}</p>
          <div className="ml-auto flex items-center gap-2">
            <CommandMenu />
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account"
                  className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <AccountAvatar account={account} className="h-8 w-8" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
                  {account.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/dashboard/settings">
                    <Settings /> Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={account.handleSignOut}>
                  <LogOut /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="pb-24 md:pb-10">{children}</main>
      </div>

      {/* Mobile dock: the four places people go most, with creating in the middle. */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <DockItem to="/dashboard" label="Home" active={pathname === "/dashboard"}>
          <Home />
        </DockItem>
        <DockItem
          to="/dashboard/links"
          label="Links"
          active={pathname.startsWith("/dashboard/links")}
        >
          <Link2 />
        </DockItem>
        <Link
          to="/dashboard/create"
          aria-label="New link"
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow"
        >
          <Plus className="h-5 w-5" />
        </Link>
        <DockItem
          to="/dashboard/analytics"
          label="Analytics"
          active={pathname === "/dashboard/analytics"}
        >
          <BarChart3 />
        </DockItem>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex cursor-pointer flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground"
        >
          <Menu className="h-5 w-5" />
          Menu
        </button>
      </nav>
    </div>
  );
}
