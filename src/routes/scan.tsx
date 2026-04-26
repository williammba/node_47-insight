import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useServerFn } from "@tanstack/react-start";
import { runScan } from "@/lib/scan.functions";
import { supabase } from "@/integrations/supabase/client";
import { NavBar, Footer } from "@/components/NavBar";
import { ScanCards } from "@/components/ScanCards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Radar, Crown, Lock, AlertCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";

const DEMO_SCAN_OUTPUT = `🎯 MATCH CARD
⚽ Match: Manchester City vs Brighton
📊 Odds Rating: -18
📈 Market: STABLE
👕 Lineup: Expected ✅ — Live ✅ (Haaland confirmed)
📉 Odds Movement: Dropping
🧠 Bookmaker: FAIR
⚠ Trap Level: LOW
⭐ Score: 8.7/10
💰 Stake: 2U
✅ Decision: BET

Short Reason: Strong negative odds rating, dropping odds confirm sharp money on home side, full strength lineup, no trap signals.

🎯 MATCH CARD
⚽ Match: Real Madrid vs Getafe
📊 Odds Rating: -14
📈 Market: NORMAL
👕 Lineup: Expected ✅ — Live ⚠ (Vinicius rested)
📉 Odds Movement: Stable
🧠 Bookmaker: FAIR
⚠ Trap Level: LOW
⭐ Score: 7.8/10
💰 Stake: 1.5U
✅ Decision: BET

Short Reason: Clear structural edge, Madrid's depth covers Vinicius absence, market behaving normally without warning signs.

🎯 MATCH CARD
⚽ Match: Bayer Leverkusen vs Werder Bremen
📊 Odds Rating: -12
📈 Market: NORMAL
👕 Lineup: Expected ✅ — Live ✅
📉 Odds Movement: Dropping
🧠 Bookmaker: SHADED
⚠ Trap Level: MEDIUM
⭐ Score: 7.1/10
💰 Stake: 1U
✅ Decision: BET

Short Reason: Solid odds rating with confirming market drop, but bookmaker pricing slightly shaded — moderate stake only.

🎯 MATCH CARD
⚽ Match: PSG vs Lyon
📊 Odds Rating: -9
📈 Market: SUSPICIOUS
👕 Lineup: Expected ⚠ — Live ❌ (Mbappé OUT)
📉 Odds Movement: Rising
🧠 Bookmaker: TRAP
⚠ Trap Level: HIGH
⭐ Score: 4.2/10
💰 Stake: 0U
❌ Decision: NO BET

Short Reason: Rising odds + key player out + trap pattern detected. Stay out.

🏆 TOP PICKS

🥇 #1 — Manchester City vs Brighton (2U)
🥈 #2 — Real Madrid vs Getafe (1.5U)
🥉 #3 — Bayer Leverkusen vs Werder Bremen (1U)

BANKER: Manchester City vs Brighton — Score 8.7/10`;

type DateOption = "today" | "tomorrow" | "day_after_tomorrow";

export const Route = createFileRoute("/scan")({
  head: () => ({
    meta: [
      { title: "Console de scan — NODE_47" },
      { name: "description", content: "Console de scan NODE_47 : analyse disciplinée des marchés football." },
    ],
  }),
  component: ScanConsole,
});

function ScanConsole() {
  const { user, loading, hasActiveSubscription, subscriptionExpiresAt } = useAuth();
  const navigate = useNavigate();
  const runScanFn = useServerFn(runScan);

  const [dateOpt, setDateOpt] = useState<DateOption>("today");
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [usedToday, setUsedToday] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    supabase
      .from("scan_usage")
      .select("count")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle()
      .then(({ data }) => setUsedToday(data?.count ?? 0));
  }, [user, result]);

  const handleScan = async () => {
    setErrorBanner(null);
    setResult(null);
    setScanning(true);
    try {
      const res = await runScanFn({ data: { targetDate: dateOpt } });
      if (!res.ok) {
        setErrorBanner(res.message);
        toast.error(res.message);
      } else {
        setResult(res.result);
        toast.success(`Scan complete · ${res.remaining} scan${res.remaining === 1 ? "" : "s"} left today`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Scan failed";
      setErrorBanner(msg);
      toast.error(msg);
    } finally {
      setScanning(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const remaining = Math.max(0, 2 - usedToday);
  const canScan = hasActiveSubscription && remaining > 0 && !scanning;

  return (
    <div className="min-h-screen">
      <NavBar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        <section className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
            <span className="pulse-dot" /> Market Scanning Desk
          </div>
          <h1 className="mt-4 font-mono text-4xl font-bold tracking-tight sm:text-5xl">
            SCAN. <span className="text-primary">VALIDATE.</span> PROCEED.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
            Disciplined football market scanner. Structural signals, trap detection, and clean execution only.
          </p>
        </section>

        {!hasActiveSubscription && (
          <Card className="mb-6 border-banker/40 bg-banker/5">
            <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Crown className="mt-0.5 h-5 w-5 text-banker" />
                <div>
                  <p className="font-semibold text-banker">Forfait requis</p>
                  <p className="text-sm text-muted-foreground">
                    Activez un plan en USDT (TRC20) pour lancer un scan.
                  </p>
                </div>
              </div>
              <Link to="/subscribe">
                <Button className="bg-banker text-banker-foreground hover:bg-banker/90">Voir les forfaits</Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {hasActiveSubscription && subscriptionExpiresAt && (
          <div className="mb-6 flex items-center justify-between rounded-md border border-primary/30 bg-primary/5 px-4 py-2.5 font-mono text-xs">
            <span className="flex items-center gap-2 text-primary">
              <span className="pulse-dot" /> ACCESS GRANTED
            </span>
            <span className="text-muted-foreground">
              Expire {new Date(subscriptionExpiresAt).toLocaleString()}
            </span>
          </div>
        )}

        <Card className="mb-6 overflow-hidden border-border bg-card/60 shadow-card backdrop-blur">
          <CardContent className="p-6 sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-mono text-sm uppercase tracking-[0.25em] text-muted-foreground">
                &gt; Scan Console
              </h2>
              <span className="font-mono text-xs text-muted-foreground">
                {remaining}/2 scans restants
              </span>
            </div>

            <div className="mb-6 grid grid-cols-3 gap-2">
              {([
                { v: "today", l: "Aujourd'hui" },
                { v: "tomorrow", l: "Demain" },
                { v: "day_after_tomorrow", l: "J+2" },
              ] as { v: DateOption; l: string }[]).map((opt) => (
                <button
                  key={opt.v}
                  onClick={() => setDateOpt(opt.v)}
                  disabled={scanning}
                  className={`rounded-md border px-3 py-3 font-mono text-xs uppercase tracking-wider transition ${
                    dateOpt === opt.v
                      ? "border-primary bg-primary/10 text-primary shadow-glow"
                      : "border-border bg-secondary/40 text-muted-foreground hover:border-border hover:text-foreground"
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>

            <Button
              onClick={handleScan}
              disabled={!canScan}
              className="h-14 w-full gradient-signal font-mono text-base font-bold uppercase tracking-[0.25em] text-primary-foreground shadow-glow disabled:opacity-50"
            >
              {scanning ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  SCANNING…
                </>
              ) : !hasActiveSubscription ? (
                <>
                  <Lock className="mr-2 h-4 w-4" />
                  VERROUILLÉ
                </>
              ) : remaining === 0 ? (
                "LIMITE QUOTIDIENNE ATTEINTE"
              ) : (
                <>
                  <Radar className="mr-2 h-5 w-5" />[ RUN SCAN ]
                </>
              )}
            </Button>

            <Button
              onClick={() => {
                setErrorBanner(null);
                setResult(DEMO_SCAN_OUTPUT);
                toast.success("Demo scan loaded — preview only, no quota used");
              }}
              variant="outline"
              className="mt-3 h-10 w-full gap-2 font-mono text-xs uppercase tracking-[0.2em]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Demo Scan (preview UI)
            </Button>

            {scanning && (
              <div className="mt-4 overflow-hidden rounded-md border border-primary/30">
                <div className="h-1 bg-primary/20">
                  <div
                    className="h-full bg-gradient-to-r from-transparent via-primary to-transparent"
                    style={{
                      backgroundSize: "200% 100%",
                      animation: "shimmer 1.6s linear infinite",
                    }}
                  />
                </div>
                <div className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  &gt; PHASE 0 → time filter… PHASE 1 → soccer-rating signals… PHASE 5 → trap detection…
                </div>
              </div>
            )}

            {errorBanner && (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-nobet/40 bg-nobet/10 p-3 text-sm text-nobet">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorBanner}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {result && <ScanCards text={result} />}

        {!result && !scanning && (
          <Card className="border-dashed border-border bg-transparent">
            <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
              <Radar className="h-8 w-8 text-muted-foreground" />
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                En attente d'instruction
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Choisissez une date cible et appuyez sur [ RUN SCAN ]. Le desk filtre les marchés et renvoie
                les match cards et top picks du jour.
              </p>
            </CardContent>
          </Card>
        )}
      </main>

      <Footer />
    </div>
  );
}
