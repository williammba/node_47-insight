import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { LogOut, Crown, History as HistoryIcon, Wallet, ShieldCheck } from "lucide-react";

export function NavBar() {
  const { user, isAdmin, hasActiveSubscription, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth" });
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

              <Link to="/subscribe">
                <Button size="sm" variant="ghost">
                  <Wallet className="h-4 w-4" />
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

              <Button size="sm" variant="ghost" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
              </Button>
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
