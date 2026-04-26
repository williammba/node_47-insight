import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { LogoMark } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
});

function AuthPage() {
  const t = useT();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const resumeAfterLogin = () => {
    try {
      const pending = typeof window !== "undefined" ? window.sessionStorage.getItem("node47.pendingPlan") : null;
      if (pending) {
        navigate({ to: "/subscribe" });
        return;
      }
    } catch {}
    navigate({ to: "/" });
  };

  useEffect(() => {
    if (!loading && user) resumeAfterLogin();
  }, [user, loading]);

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;

        if (!data.session) {
          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (signInErr) {
            toast.success(t("auth.checkEmail"));
            setMode("signin");
            return;
          }
        }
        toast.success(t("auth.welcome"));
        resumeAfterLogin();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success(t("auth.welcome"));
        resumeAfterLogin();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("auth.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-3 flex justify-end">
          <LanguageSwitcher />
        </div>
        <Link to="/" className="mb-8 flex flex-col items-center gap-3">
          <LogoMark size={56} />
          <div className="text-center">
            <div className="font-mono text-2xl font-bold">
              NODE<span className="text-primary">_47</span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              Scan · Validate · Proceed
            </div>
          </div>
        </Link>

        <Card className="border-border bg-card/60 shadow-card backdrop-blur">
          <CardContent className="p-6">
            <div className="mb-6 flex rounded-md border border-border p-1">
              <button
                type="button"
                onClick={() => setMode("signin")}
                className={`flex-1 rounded-sm py-1.5 text-sm font-medium transition ${
                  mode === "signin" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {t("auth.signin")}
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`flex-1 rounded-sm py-1.5 text-sm font-medium transition ${
                  mode === "signup" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {t("auth.signup")}
              </button>
            </div>

            <form onSubmit={handle} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@node47.io"
                  autoComplete="email"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">{t("auth.password")}</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                />
              </div>
              <Button type="submit" disabled={busy} className="w-full gradient-signal text-primary-foreground">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "signin" ? t("auth.enterDesk") : t("auth.createAccount")}
              </Button>
            </form>

            <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              {t("auth.tagline")}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
