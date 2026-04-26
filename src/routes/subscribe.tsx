import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { NavBar, Footer } from "@/components/NavBar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { PLANS, USDT_WALLET, type Plan } from "@/lib/plans";
import { toast } from "sonner";
import { Copy, Crown, Loader2, CheckCircle2, Clock, XCircle, QrCode, Info, Eye, Lock } from "lucide-react";
import usdtQrCode from "@/assets/usdt-trc20-qr.jpg";

const PENDING_PLAN_KEY = "node47.pendingPlan";

const SAVINGS_KEY: Record<string, string> = {
  "1d": "sub.savings.none",
  "3d": "sub.savings.17",
  "7d": "sub.savings.50",
  "1m": "sub.savings.42",
};

const TOOLTIP_KEY: Record<string, string> = {
  "1d": "sub.tooltip.1d",
  "3d": "sub.tooltip.3d",
  "7d": "sub.tooltip.7d",
  "1m": "sub.tooltip.1m",
};

const BEST_FOR_KEY: Record<string, string> = {
  "1d": "sub.bestFor.1d",
  "3d": "sub.bestFor.3d",
  "7d": "sub.bestFor.7d",
  "1m": "sub.bestFor.1m",
};

export const Route = createFileRoute("/subscribe")({
  component: SubscribePage,
});

interface PaymentRequest {
  id: string;
  plan: string;
  amount_usdt: number;
  duration_days: number;
  tx_hash: string;
  status: string;
  admin_note: string | null;
  created_at: string;
}

function SubscribePage() {
  const t = useT();
  const { user, loading, hasActiveSubscription, subscriptionExpiresAt, subscriptionPlan, refresh } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Plan | null>(null);
  const [txHash, setTxHash] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const PAYMENT_WINDOW_SECONDS = 15 * 60;
  const [deadline, setDeadline] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(PAYMENT_WINDOW_SECONDS);

  // Start / reset countdown when a plan is selected
  useEffect(() => {
    if (!selected) {
      setDeadline(null);
      setSecondsLeft(PAYMENT_WINDOW_SECONDS);
      return;
    }
    const end = Date.now() + PAYMENT_WINDOW_SECONDS * 1000;
    setDeadline(end);
    setSecondsLeft(PAYMENT_WINDOW_SECONDS);
  }, [selected?.id]);

  // Tick every second
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        toast.error(t("sub.expiredToast"));
        setSelected(null);
        setTxHash("");
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  const expired = selected !== null && secondsLeft <= 0;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const loadRequests = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("payment_requests")
      .select("id, plan, amount_usdt, duration_days, tx_hash, status, admin_note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setRequests(data ?? []);
  };

  useEffect(() => {
    loadRequests();
  }, [user]);

  // Resume pending plan after authentication
  useEffect(() => {
    if (!user) return;
    let pendingId: string | null = null;
    try {
      pendingId = window.sessionStorage.getItem(PENDING_PLAN_KEY);
    } catch {}
    if (!pendingId) return;
    try {
      window.sessionStorage.removeItem(PENDING_PLAN_KEY);
    } catch {}
    if (hasActiveSubscription && subscriptionPlan) {
      const matching = PLANS.find((p) => p.id === pendingId);
      if (matching && matching.label === subscriptionPlan) {
        toast.info(t("sub.alreadyActive"));
        return;
      }
    }
    const plan = PLANS.find((p) => p.id === pendingId);
    if (plan) {
      setSelected(plan);
      toast.success(t("sub.resumed"));
    }
  }, [user, hasActiveSubscription, subscriptionPlan]);

  const copy = () => {
    navigator.clipboard.writeText(USDT_WALLET);
    toast.success(t("common.copied"));
  };

  const submitTx = async () => {
    if (!user || !selected || !txHash.trim()) return;
    if (deadline && Date.now() > deadline) {
      toast.error(t("sub.expiredToast"));
      setSelected(null);
      setTxHash("");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("payment_requests").insert({
        user_id: user.id,
        plan: selected.label,
        amount_usdt: selected.amount_usdt,
        duration_days: selected.duration_days,
        tx_hash: txHash.trim(),
        status: "pending",
      });
      if (error) throw error;
      toast.success(t("sub.submitted"));
      setTxHash("");
      setSelected(null);
      await loadRequests();
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("sub.submitFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-12">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-banker/40 bg-banker/5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.3em] text-banker">
            <Crown className="h-3 w-3" /> {t("sub.badge")}
          </div>
          <h1 className="mt-3 break-words font-mono text-2xl font-bold sm:text-3xl md:text-4xl">{t("sub.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("sub.subtitle")}
          </p>
        </div>

        {user && hasActiveSubscription && (
          <div className="mx-auto mb-8 max-w-md rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-center font-mono text-xs">
            <span className="text-primary">{t("nav.active")}</span> · {t("sub.activeUntil")}{" "}
            <span className="text-foreground">{new Date(subscriptionExpiresAt!).toLocaleString()}</span>
          </div>
        )}

        {/* Browsing-mode banner (visible to guests) */}
        {!user && (
          <div className="mx-auto mb-6 max-w-2xl rounded-md border border-border bg-secondary/30 px-4 py-3 text-center text-xs text-muted-foreground">
            <div className="inline-flex items-center gap-2 font-mono uppercase tracking-[0.2em]">
              <Eye className="h-3.5 w-3.5" /> {t("sub.viewMode")}
            </div>
          </div>
        )}

        {/* Plans */}
        <TooltipProvider delayDuration={200}>
          <div className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((p) => {
              const isSel = selected?.id === p.id;
              const isCurrent = !!user && hasActiveSubscription && subscriptionPlan === p.label;
              const tooltipText = t(TOOLTIP_KEY[p.id] ?? "");
              return (
                <div
                  key={p.id}
                  className={`relative flex flex-col rounded-lg border p-5 text-left transition ${
                    isSel
                      ? "border-primary bg-primary/10 shadow-glow"
                      : isCurrent
                        ? "border-bet/50 bg-bet/5"
                        : p.highlight
                          ? "border-banker/50 bg-banker/5"
                          : "border-border bg-card"
                  }`}
                >
                  {p.highlight && !isCurrent && (
                    <span className="absolute -top-2 right-3 rounded-full bg-banker px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-banker-foreground">
                      POPULAR
                    </span>
                  )}
                  {isCurrent && (
                    <span className="absolute -top-2 right-3 inline-flex items-center gap-1 rounded-full bg-bet px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-bet-foreground">
                      <CheckCircle2 className="h-2.5 w-2.5" /> {t("sub.currentPlan")}
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                      {p.label}
                    </div>
                    {tooltipText && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={tooltipText}
                            className="text-muted-foreground/60 hover:text-foreground"
                          >
                            <Info className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-[220px] text-center">
                          {tooltipText}
                        </TooltipContent>
                      </Tooltip>
                    )}
                  </div>

                  <div className="mt-2 font-mono text-3xl font-bold">
                    {p.amount_usdt}
                    <span className="ml-1 text-sm text-muted-foreground">USDT</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {p.duration_days}
                    {t("sub.dayAccess")}
                  </div>
                  <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {(p.amount_usdt / p.duration_days).toFixed(2)} USDT {t("sub.pricePerDay")}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={isCurrent}
                    onClick={() => {
                      if (isCurrent) return;
                      if (!user) {
                        try {
                          window.sessionStorage.setItem(PENDING_PLAN_KEY, p.id);
                        } catch {}
                        toast.info(t("sub.loginRequired"));
                        navigate({ to: "/auth" });
                        return;
                      }
                      setSelected(p);
                    }}
                    className={`mt-4 w-full font-mono text-xs uppercase tracking-wider ${
                      isCurrent ? "" : "gradient-signal text-primary-foreground"
                    }`}
                    variant={isCurrent ? "outline" : "default"}
                  >
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {t("sub.currentPlan")}
                      </span>
                    ) : !user ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5" /> {t("sub.subscribeCta")}
                      </span>
                    ) : (
                      t("sub.subscribeCta")
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        </TooltipProvider>

        {/* Comparison table — fully visible without sign-in */}
        <section className="mb-10">
          <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
            {t("sub.compareTitle")}
          </h2>
          <div className="overflow-x-auto rounded-lg border border-border bg-card/60">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary/40">
                <tr className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">{t("sub.compareCol.feature")}</th>
                  {PLANS.map((p) => (
                    <th key={p.id} className="px-3 py-2.5 text-center">
                      {p.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">{t("sub.compareCol.duration")}</td>
                  {PLANS.map((p) => (
                    <td key={p.id} className="px-3 py-2.5 text-center font-mono">
                      {p.duration_days}
                      {t("sub.dayAccess")}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">{t("sub.compareCol.price")}</td>
                  {PLANS.map((p) => (
                    <td key={p.id} className="px-3 py-2.5 text-center font-mono">
                      <span className="font-bold">{p.amount_usdt}</span>
                      <span className="ml-1 text-xs text-muted-foreground">USDT</span>
                      <div className="text-[10px] text-muted-foreground">{p.fcfa}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">{t("sub.compareCol.scans")}</td>
                  {PLANS.map((p) => (
                    <td key={p.id} className="px-3 py-2.5 text-center font-mono">
                      2
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">{t("sub.compareCol.savings")}</td>
                  {PLANS.map((p) => {
                    const k = SAVINGS_KEY[p.id] ?? "sub.savings.none";
                    const isNone = k === "sub.savings.none";
                    return (
                      <td
                        key={p.id}
                        className={`px-3 py-2.5 text-center font-mono ${
                          isNone ? "text-muted-foreground" : "text-bet font-bold"
                        }`}
                      >
                        {t(k)}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="px-3 py-2.5 text-muted-foreground">{t("sub.compareCol.bestFor")}</td>
                  {PLANS.map((p) => (
                    <td key={p.id} className="px-3 py-2.5 text-center text-xs text-muted-foreground">
                      {t(BEST_FOR_KEY[p.id] ?? "")}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Payment instructions */}
        {selected && (
          <Card className="mb-8 border-primary/30 bg-card/80 shadow-card">
            <CardContent className="space-y-5 p-6">
              {/* Countdown */}
              <div
                className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3 ${
                  expired
                    ? "border-nobet/40 bg-nobet/10"
                    : secondsLeft <= 60
                      ? "border-nobet/40 bg-nobet/5"
                      : "border-banker/40 bg-banker/5"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Clock className={`h-4 w-4 ${expired ? "text-nobet" : "text-banker"}`} />
                  <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                    {expired ? t("sub.expired") : t("sub.timeLeft")}
                  </span>
                </div>
                <span
                  className={`font-mono text-lg font-bold tabular-nums ${
                    expired ? "text-nobet" : secondsLeft <= 60 ? "text-nobet" : "text-banker"
                  }`}
                  aria-live="polite"
                >
                  {mm}:{ss}
                </span>
              </div>

              <div>
                <div className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{t("sub.step1")}</div>
                <p className="mt-1 text-sm">
                  {t("sub.step1Body1")} <span className="font-mono font-bold text-primary">{selected.amount_usdt} USDT</span> {t("sub.step1Body2")}{" "}
                  <span className="font-mono">TRC20</span> {t("sub.step1Body3")}
                </p>
              </div>

              <div className="rounded-md border border-border bg-secondary/40 p-3">
                <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {t("sub.wallet")}
                </div>
                <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                  <div className="shrink-0 rounded-md border border-border bg-white p-2">
                    <img
                      src={usdtQrCode}
                      alt="QR code USDT TRC20"
                      className="h-32 w-32 object-contain"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex w-full flex-1 flex-col gap-2">
                    <div className="inline-flex items-center gap-1 self-start rounded-full border border-banker/30 bg-banker/5 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-banker">
                      <QrCode className="h-3 w-3" /> {t("sub.scanOrCopy")}
                    </div>
                    <div className="flex items-center gap-2 rounded-md border border-border bg-background/40 p-2">
                      <code className="flex-1 break-all font-mono text-xs sm:text-sm">{USDT_WALLET}</code>
                      <Button size="sm" variant="ghost" onClick={copy}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {t("sub.networkOnly")}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <div className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{t("sub.step2")}</div>
                <p className="mt-1 text-sm">{t("sub.step2Body")}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tx">{t("sub.txid")}</Label>
                <Input
                  id="tx"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder="e.g. 7a23…f9c4"
                  className="font-mono text-xs"
                />
              </div>

              <Button
                onClick={submitTx}
                disabled={submitting || expired || txHash.trim().length < 10}
                className="w-full gradient-signal text-primary-foreground"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : expired ? (
                  t("sub.expiredBtn")
                ) : (
                  t("sub.submit")
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* History */}
        {requests.length > 0 && (
          <section>
            <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
              {t("sub.requests")}
            </h2>
            <div className="space-y-2">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col gap-2 rounded-md border border-border bg-card/60 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {r.plan} · {r.amount_usdt} USDT
                    </div>
                    <div className="break-all font-mono text-[11px] text-muted-foreground">
                      {new Date(r.created_at).toLocaleString()} · TX:{" "}
                      {r.tx_hash.slice(0, 10)}…{r.tx_hash.slice(-6)}
                    </div>
                    {r.admin_note && (
                      <div className="mt-1 text-[11px] text-muted-foreground">{t("sub.note")} {r.admin_note}</div>
                    )}
                  </div>
                  <div className="shrink-0 self-start sm:self-auto">
                    <StatusBadge status={r.status} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const t = useT();
  if (status === "approved")
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-bet/40 bg-bet/10 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-bet">
        <CheckCircle2 className="h-3 w-3" /> {t("sub.approved")}
      </span>
    );
  if (status === "rejected")
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-nobet/40 bg-nobet/10 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-nobet">
        <XCircle className="h-3 w-3" /> {t("sub.rejected")}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-banker/40 bg-banker/10 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-banker">
      <Clock className="h-3 w-3" /> {t("sub.pending")}
    </span>
  );
}
