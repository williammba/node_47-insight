import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { NavBar, Footer } from "@/components/NavBar";
import { ScanCards } from "@/components/ScanCards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Radar, Crown, Lock, AlertCircle, Sparkles } from "lucide-react";
import { DeviceLockBanner } from "@/components/DeviceLockBanner";
import { ScanProgress } from "@/components/ScanProgress";
import { toast } from "sonner";

const DEMO_SCAN_OUTPUT = `════════════════════════════════════════════════
⚽ Manchester City vs Brighton — Premier League — 29 AVR · 21:00
════════════════════════════════════════════════

🌐 DONNÉES COLLECTÉES
• Sources consultées : Pinnacle, Betfair, FBref, Understat
• Cotes ouverture → actuelles : O2.5 1.78 → 1.72 (-3.4%)
• Mouvement détecté (%) : -3.4% en 6h, synchro cross-books
• xG moy. City / Brighton : 2.4 / 1.1 (6 derniers)
• Absences / actualité : Haaland confirmé, RAS Brighton

📊 MÉCANIQUE DE MARCHÉ
• Type de mouvement : SHARP
• Comportement : CONTRÔLÉ
• Biais public détecté : Public léger sur Over

🧠 INTENTION BOOKMAKER
• Position : ÉQUILIBRÉ
• Lecture : ligne défendue, mouvement cohérent avec data

⚠️ TRAP CHECK
• Niveau : LOW
• Facteurs identifiés : aucun signal critique

🔬 SIGNAUX PAR MARCHÉ
• 1X2        : MOYEN — value limitée sur favori
• AH         : PROPRE — différentiel xG net
• Over/Under : PROPRE — xG total cohérent
• BTTS       : MOYEN — Brighton défensivement faible

✅ MARKET CLEANLINESS : PROPRE

🎯 SIGNAL RETENU
• Marché : OVER 2.5
• Sélection : Over 2.5 buts
• Cote minimum acceptable : 1.70
• Timing : avant compositions officielles
• Condition d'annulation : si cote < 1.65 ne pas jouer

💰 MISE
• Clarté du signal : 🟢 PROPRE
• Mise recommandée : 2.5 U

📌 DÉCISION FINALE
✅ BET

💬 SYNTHÈSE FOLLOWERS
City attaque toujours fort, Brighton concède. Marché propre, mouvement sharp confirmé. Over 2.5 à 1.72 — mise 2.5U.

Format : 9:16 (1080x1920)
Background : #0a0f1a
Accent : #00ff9d

@NODE_47
PREMIER LEAGUE
29 AVR · 21:00
═══════════════════════
MAN CITY ⚔ BRIGHTON
═══════════════════════
🎯 ANALYSE
Marché : OVER 2.5
Cote : 1.72
Mise : 2.5 U
═══════════════════════
Signal : 🟢 PROPRE
▶ City attaque dominante
▶ Brighton défense fragile
═══════════════════════
⚠️ Si cote < 1.65 ne pas jouer
Contenu informatif uniquement. Pariez de manière responsable.

════════════════════════════════════════════════
⚽ PSG vs Lyon — Ligue 1 — 30 AVR · 21:00
════════════════════════════════════════════════

🌐 DONNÉES COLLECTÉES
• Sources consultées : Pinnacle, Oddsportal
• Cotes ouverture → actuelles : PSG 1.45 → 1.52 (+4.8%)
• Mouvement détecté (%) : montée tardive malgré actu favorable
• xG moy. PSG / Lyon : 2.1 / 1.0
• Absences / actualité : Mbappé OUT (annoncé tard)

📊 MÉCANIQUE DE MARCHÉ
• Type de mouvement : REVERSE
• Comportement : MANIPULÉ
• Biais public détecté : public massif sur PSG

🧠 INTENTION BOOKMAKER
• Position : AGRESSIF
• Lecture : cote PSG attractive sans logique data

⚠️ TRAP CHECK
• Niveau : HIGH
• Facteurs identifiés : info clé manquante, cotes attractives, narratif fort

🔬 SIGNAUX PAR MARCHÉ
• 1X2        : SALE — trap clair
• AH         : SALE
• Over/Under : MOYEN
• BTTS       : MOYEN

✅ MARKET CLEANLINESS : PAS PROPRE

🎯 SIGNAL RETENU
• Marché : —
• Sélection : —
• Cote minimum acceptable : —
• Timing : —
• Condition d'annulation : —

💰 MISE
• Clarté du signal : 🔴 SALE
• Mise recommandée : 0 U

📌 DÉCISION FINALE
⚠️ NO BET

💬 SYNTHÈSE FOLLOWERS
PSG sans Mbappé, cote pourtant attractive : trap classique. On reste à l'écart.`;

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
  const t = useT();
  const { user, loading, hasActiveSubscription, subscriptionExpiresAt } = useAuth();
  const navigate = useNavigate();

  const [dateOpt, setDateOpt] = useState<DateOption>("today");
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [usedToday, setUsedToday] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  // Server-driven current phase (0..7). `undefined` = simulated mode.
  const [currentPhase, setCurrentPhase] = useState<number | undefined>(undefined);
  // Live streaming text accumulated from SSE deltas.
  const [streamingText, setStreamingText] = useState("");
  const abortRef = useRef<AbortController | null>(null);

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

  // Cancel any in-flight stream when leaving the page.
  useEffect(() => () => abortRef.current?.abort(), []);

  /**
   * Open the SSE stream and dispatch its events to local state.
   * Errors and rate-limits are surfaced via the error banner + toast,
   * matching the previous server-function behavior.
   */
  const handleScan = async () => {
    if (!user) return;
    setErrorBanner(null);
    setResult(null);
    setStreamingText("");
    setCurrentPhase(undefined);
    setScanning(true);

    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    let assembled = "";
    let finalText: string | null = null;
    let remaining: number | null = null;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error(t("scan.failed"));

      const resp = await fetch("/api/scan/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetDate: dateOpt }),
        signal: controller.signal,
      });

      if (!resp.body) throw new Error(t("scan.failed"));

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let stopped = false;

      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (!payload) continue;
          try {
            const evt = JSON.parse(payload);
            if (evt.type === "phase" && typeof evt.n === "number") {
              setCurrentPhase(evt.n);
            } else if (evt.type === "delta" && typeof evt.text === "string") {
              assembled += evt.text;
              setStreamingText(assembled);
            } else if (evt.type === "done") {
              finalText = typeof evt.full === "string" ? evt.full : assembled;
              remaining = typeof evt.remaining === "number" ? evt.remaining : null;
              stopped = true;
              break;
            } else if (evt.type === "error") {
              throw new Error(evt.message || t("scan.failed"));
            }
          } catch (err) {
            if (err instanceof Error && err.message) throw err;
          }
        }
      }

      if (finalText !== null) {
        setResult(finalText);
        const left = remaining ?? Math.max(0, 2 - (usedToday + 1));
        toast.success(`${t("scan.complete")} ${left} ${t("scan.left")}`);
      } else {
        setResult(assembled || t("scan.failed"));
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const msg = e instanceof Error ? e.message : t("scan.failed");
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

      <main className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-12">
        <section className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
            <span className="pulse-dot" /> {t("scan.badge")}
          </div>
          <h1 className="mt-4 break-words font-mono text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            {t("scan.title1")} <span className="text-primary">{t("scan.title2")}</span> {t("scan.title3")}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
            {t("scan.subtitle")}
          </p>
        </section>

        <div className="mb-6">
          <DeviceLockBanner />
        </div>

        {!hasActiveSubscription && (
          <Card className="mb-6 border-banker/40 bg-banker/5">
            <CardContent className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex items-start gap-3">
                <Crown className="mt-0.5 h-5 w-5 shrink-0 text-banker" />
                <div className="min-w-0">
                  <p className="font-semibold text-banker">{t("scan.planRequired")}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("scan.planRequiredBody")}
                  </p>
                </div>
              </div>
              <Link to="/subscribe" className="w-full sm:w-auto">
                <Button className="w-full bg-banker text-banker-foreground hover:bg-banker/90 sm:w-auto">{t("scan.viewPlans")}</Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {hasActiveSubscription && subscriptionExpiresAt && (
          <div className="mb-6 flex flex-col gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2.5 font-mono text-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <span className="flex items-center gap-2 text-primary">
              <span className="pulse-dot" /> {t("scan.accessGranted")}
            </span>
            <span className="break-all text-muted-foreground sm:break-normal">
              {t("scan.expires")} {new Date(subscriptionExpiresAt).toLocaleString()}
            </span>
          </div>
        )}

        <Card className="mb-6 overflow-hidden border-border bg-card/60 shadow-card backdrop-blur">
          <CardContent className="p-4 sm:p-6 md:p-8">
            <div className="mb-5 flex items-center justify-between gap-2">
              <h2 className="truncate font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground sm:text-sm sm:tracking-[0.25em]">
                {t("scan.consoleHeader")}
              </h2>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {remaining}/2 {t("scan.remaining")}
              </span>
            </div>

            <div className="mb-6 grid grid-cols-3 gap-1.5 sm:gap-2">
              {([
                { v: "today", l: t("scan.today") },
                { v: "tomorrow", l: t("scan.tomorrow") },
                { v: "day_after_tomorrow", l: t("scan.dayAfter") },
              ] as { v: DateOption; l: string }[]).map((opt) => (
                <button
                  key={opt.v}
                  onClick={() => setDateOpt(opt.v)}
                  disabled={scanning}
                  className={`break-words rounded-md border px-2 py-2.5 font-mono text-[10px] uppercase tracking-wider transition sm:px-3 sm:py-3 sm:text-xs ${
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
              className="h-12 w-full gradient-signal font-mono text-sm font-bold uppercase tracking-[0.2em] text-primary-foreground shadow-glow disabled:opacity-50 sm:h-14 sm:text-base sm:tracking-[0.25em]"
            >
              {scanning ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {t("scan.scanning")}
                </>
              ) : !hasActiveSubscription ? (
                <>
                  <Lock className="mr-2 h-4 w-4" />
                  {t("scan.locked")}
                </>
              ) : remaining === 0 ? (
                t("scan.dailyLimit")
              ) : (
                <>
                  <Radar className="mr-2 h-5 w-5" />{t("scan.runScan")}
                </>
              )}
            </Button>

            <Button
              onClick={() => {
                if (scanning) return;
                setErrorBanner(null);
                setResult(null);
                setStreamingText("");
                setCurrentPhase(0);
                setScanning(true);

                const controller = new AbortController();
                abortRef.current?.abort();
                abortRef.current = controller;

                // Replay the demo output as if it were streaming in: chunk
                // the text into small slices and walk through the 8 phases on
                // a fixed timeline so the progress UI is fully exercised.
                const text = DEMO_SCAN_OUTPUT;
                const totalMs = 6000;
                const tickMs = 40;
                const ticks = Math.ceil(totalMs / tickMs);
                const step = Math.max(1, Math.ceil(text.length / ticks));
                let i = 0;
                let phase = 0;
                const start = performance.now();

                const id = window.setInterval(() => {
                  if (controller.signal.aborted) {
                    window.clearInterval(id);
                    return;
                  }
                  i = Math.min(text.length, i + step);
                  setStreamingText(text.slice(0, i));

                  // Advance the phase based on elapsed time (8 phases over totalMs).
                  const elapsed = performance.now() - start;
                  const nextPhase = Math.min(7, Math.floor((elapsed / totalMs) * 8));
                  if (nextPhase !== phase) {
                    phase = nextPhase;
                    setCurrentPhase(phase);
                  }

                  if (i >= text.length) {
                    window.clearInterval(id);
                    setCurrentPhase(7);
                    setResult(text);
                    setScanning(false);
                    toast.success(t("scan.demoLoaded"));
                  }
                }, tickMs);
              }}
              disabled={scanning}
              variant="outline"
              className="mt-3 h-10 w-full gap-2 font-mono text-xs uppercase tracking-[0.2em]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t("scan.loadDemo")}
            </Button>

            {scanning && <ScanProgress active={scanning} currentPhase={currentPhase} />}

            {scanning && streamingText && (
              <div className="mt-4 max-h-72 overflow-y-auto rounded-md border border-border bg-background/50 p-3 font-mono text-xs leading-relaxed text-muted-foreground">
                <pre className="whitespace-pre-wrap break-words">{streamingText}<span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-primary align-middle" /></pre>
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
                {t("scan.waiting")}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {t("scan.waitingBody")}
              </p>
            </CardContent>
          </Card>
        )}
      </main>

      <Footer />
    </div>
  );
}
