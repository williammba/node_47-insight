import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LogOut,
  Crown,
  History as HistoryIcon,
  Wallet,
  ShieldCheck,
  RefreshCw,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";

export function NavBar() {
  const { user, isAdmin, hasActiveSubscription, subscriptionExpiresAt, signOut, refresh } =
    useAuth();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth" });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
      toast.success("Access re-synced", {
        description: hasActiveSubscription
          ? `Subscription active${
              subscriptionExpiresAt
                ? ` until ${new Date(subscriptionExpiresAt).toLocaleDateString()}`
                : ""
            }${isAdmin ? " · admin" : ""}`
          : isAdmin
            ? "Admin access confirmed"
            : "No active subscription",
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2.5">
          <LogoMark size={32} />
          <div className="leading-none">
            <div className="font-mono text-lg font-bold tracking-tight">
              NODE<span className="text-primary">_47</span>
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              Scan · Validate · Proceed
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5">
          {user && (
            <>
              {hasActiveSubscription ? (
                <span className="hidden items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary sm:inline-flex">
                  <span className="pulse-dot" />
                  ACTIVE
                </span>
              ) : (
                <Link to="/subscribe">
                  <Button size="sm" variant="outline" className="border-banker text-banker hover:bg-banker/10">
                    <Crown className="mr-1.5 h-3.5 w-3.5" />
                    Subscribe
                  </Button>
                </Link>
              )}

              <Link to="/history">
                <Button size="sm" variant="ghost">
                  <HistoryIcon className="h-4 w-4" />
                  <span className="ml-1.5 hidden sm:inline">History</span>
                </Button>
              </Link>

              {isAdmin && (
                <Link to="/admin">
                  <Button size="sm" variant="ghost">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="ml-1.5 hidden sm:inline">Admin</span>
                  </Button>
                </Link>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="ghost" className="gap-1.5">
                    <UserCircle2 className="h-4 w-4" />
                    <span className="hidden max-w-[140px] truncate sm:inline">{user.email}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel className="font-normal">
                    <div className="truncate text-sm font-medium">{user.email}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {isAdmin && (
                        <span className="rounded border border-banker/40 bg-banker/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-banker">
                          admin
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                          hasActiveSubscription
                            ? "border-bet/40 bg-bet/10 text-bet"
                            : "border-border bg-secondary/40 text-muted-foreground"
                        }`}
                      >
                        {hasActiveSubscription ? "active" : "no sub"}
                      </span>
                    </div>
                    {hasActiveSubscription && subscriptionExpiresAt && (
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Until {new Date(subscriptionExpiresAt).toLocaleDateString()}
                      </div>
                    )}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleRefresh} disabled={refreshing}>
                    <RefreshCw
                      className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                    />
                    Refresh my access
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/subscribe">
                      <Wallet className="mr-2 h-4 w-4" />
                      Subscription
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/history">
                      <HistoryIcon className="mr-2 h-4 w-4" />
                      Scan history
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem asChild>
                      <Link to="/admin">
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        Admin desk
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleSignOut} className="text-nobet focus:text-nobet">
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
          {!user && (
            <Link to="/auth">
              <Button size="sm" className="gradient-signal text-primary-foreground">
                Sign in
              </Button>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border py-8 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.4em] text-muted-foreground">
        SCAN. <span className="text-primary">VALIDATE.</span> PROCEED.
      </p>
    </footer>
  );
}
