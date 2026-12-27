import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { LogOut, User as UserIcon, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { InstallAppButton } from "@/components/InstallAppButton";
import { useBioHeaderHidden } from "@/lib/bio-chrome";

export function Navbar() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const bioHeaderHidden = useBioHeaderHidden();

  // Authenticated dashboard area uses its own sidebar shell.
  if (pathname.startsWith("/dashboard")) return null;
  // Marketing pages render their own header.
  if (pathname === "/" || pathname.startsWith("/guides")) return null;
  // Authentication screens render their own split-screen brand header.
  if (pathname === "/login" || pathname === "/signup") return null;
  // Public bio pages can opt out of the top chrome.
  if (bioHeaderHidden) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login", replace: true });
  };

  const initial = user?.email?.charAt(0).toUpperCase() ?? "U";

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" aria-label="Lcinoly home">
          <Logo byline />
        </Link>

        <nav className="flex items-center gap-2">
          <InstallAppButton />
          <ThemeToggle />

          {loading ? null : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-9 w-9 rounded-full p-0">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback>{initial}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate({ to: "/dashboard" })}>
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleSignOut}>
                  <LogOut className="h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link to="/login">
                  <UserIcon className="mr-2 h-4 w-4" />
                  Log in
                </Link>
              </Button>
              <Button asChild>
                <Link to="/signup">Start free</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
