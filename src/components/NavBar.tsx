import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { LogoMark } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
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
  const t = useT();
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
      toast.success(t("nav.accessResynced"), {
        description: hasActiveSubscription
          ? `${t("nav.subActiveUntil")} ${
              subscriptionExpiresAt
                ? new Date(subscriptionExpiresAt).toLocaleDateString()
                : ""
            }${isAdmin ? " · admin" : ""}`
          : isAdmin
            ? t("nav.adminConfirmed")
            : t("nav.noActiveSub"),
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("nav.refreshFailed"));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
          <LogoMark size={28} />
          <div className="min-w-0 leading-tight">
            <div className="truncate font-mono text-sm font-bold tracking-tight sm:text-base">
              NODE<span className="text-primary">_47</span>
            </div>
            <div className="hidden whitespace-nowrap font-mono text-[8px] uppercase tracking-[0.22em] text-muted-foreground sm:block sm:text-[9px]">
              Fusion Engine
            </div>
          </div>
        </Link>

        <nav className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link to="/about" className="hidden md:block">
            <Button size="sm" variant="ghost">{t("nav.about")}</Button>
          </Link>
          <Link to="/subscribe" className="hidden md:block">
            <Button size="sm" variant="ghost">{t("nav.plans")}</Button>
          </Link>

          {user && (
            <>
              {hasActiveSubscription ? (
                <span className="hidden items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary md:inline-flex">
                  <span className="pulse-dot" />
                  {t("nav.active")}
                </span>
              ) : (
                <Link to="/subscribe" className="md:hidden">
                  <Button size="sm" variant="outline" className="h-8 border-primary px-2 text-primary hover:bg-primary/10">
                    <Crown className="h-3.5 w-3.5 sm:mr-1.5" />
                    <span className="hidden sm:inline">{t("nav.plans")}</span>
                  </Button>
                </Link>
              )}

              <Link to="/scan" className="hidden md:block">
                <Button size="sm" variant="ghost">{t("nav.scan")}</Button>
              </Link>

              <Link to="/history">
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 sm:h-9 sm:w-auto sm:px-3">
                  <HistoryIcon className="h-4 w-4" />
                  <span className="ml-1.5 hidden md:inline">{t("nav.history")}</span>
                </Button>
              </Link>

              {isAdmin && (
                <Link to="/admin">
                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 sm:h-9 sm:w-auto sm:px-3">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="ml-1.5 hidden md:inline">{t("nav.admin")}</span>
                  </Button>
                </Link>
              )}

              <ThemeToggle />
              <LanguageSwitcher />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="ghost" className="h-8 gap-1.5 px-2 sm:h-9 sm:px-3">
                    <UserCircle2 className="h-4 w-4" />
                    <span className="hidden max-w-[140px] truncate md:inline">{user.email}</span>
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
                        {hasActiveSubscription ? t("nav.statusActive") : t("nav.statusNoSub")}
                      </span>
                    </div>
                    {hasActiveSubscription && subscriptionExpiresAt && (
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {t("nav.until")} {new Date(subscriptionExpiresAt).toLocaleDateString()}
                      </div>
                    )}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleRefresh} disabled={refreshing}>
                    <RefreshCw
                      className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                    />
                    {t("nav.refreshAccess")}
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/scan">
                      <UserCircle2 className="mr-2 h-4 w-4" />
                      {t("nav.console")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/subscribe">
                      <Wallet className="mr-2 h-4 w-4" />
                      {t("nav.plans")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/history">
                      <HistoryIcon className="mr-2 h-4 w-4" />
                      {t("nav.history")}
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem asChild>
                      <Link to="/admin">
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        {t("nav.adminDesk")}
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleSignOut} className="text-nobet focus:text-nobet">
                    <LogOut className="mr-2 h-4 w-4" />
                    {t("nav.signout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
          {!user && (
            <>
              <ThemeToggle />
              <LanguageSwitcher />
              <Link
                to="/auth"
                className="text-sm text-muted-foreground transition hover:text-foreground"
              >
                {t("nav.signin")}
              </Link>
              <Link to="/auth">
                <Button
                  size="sm"
                  className="rounded-md bg-primary px-4 font-mono text-xs font-bold uppercase tracking-[0.2em] text-primary-foreground hover:bg-primary/90"
                >
                  {t("nav.signup")}
                </Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const t = useT();
  return (
    <footer className="mt-20 border-t border-border bg-background/40">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex items-center gap-3">
          <LogoMark size={40} />
          <div className="leading-tight">
            <div className="font-mono text-base font-bold tracking-tight">
              NODE<span className="text-primary">_47</span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              Fusion Engine
            </div>
          </div>
        </div>
        <p className="mt-4 max-w-md text-sm text-muted-foreground">{t("footer.tagline")}</p>

        <div className="mt-10 grid gap-10 sm:grid-cols-2">
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.25em] text-primary">{t("footer.product")}</div>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link to="/subscribe" className="text-muted-foreground hover:text-foreground">{t("nav.plans")}</Link></li>
              <li><Link to="/about" className="text-muted-foreground hover:text-foreground">{t("nav.about")}</Link></li>
              <li><Link to="/" hash="faq" className="text-muted-foreground hover:text-foreground">{t("footer.faq")}</Link></li>
            </ul>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.25em] text-primary">{t("footer.account")}</div>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link to="/auth" className="text-muted-foreground hover:text-foreground">{t("footer.signin")}</Link></li>
              <li><Link to="/auth" className="text-muted-foreground hover:text-foreground">{t("footer.signup")}</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 space-y-2 border-t border-border pt-6 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} Node_47 — {t("footer.rights")}</p>
          <p className="flex items-center gap-2">
            <span className="text-banker">⚠</span>
            {t("footer.disclaimer")}
          </p>
        </div>
      </div>
    </footer>
  );
}
