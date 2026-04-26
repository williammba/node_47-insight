import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { NavBar, Footer } from "@/components/NavBar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ShieldCheck, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

interface PR {
  id: string;
  user_id: string;
  plan: string;
  amount_usdt: number;
  duration_days: number;
  tx_hash: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  profiles?: { email: string | null; display_name: string | null } | null;
}

function AdminPage() {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<PR[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
    if (!loading && user && !isAdmin) navigate({ to: "/" });
  }, [user, loading, isAdmin, navigate]);

  const load = async () => {
    const { data } = await supabase
      .from("payment_requests")
      .select(
        "id, user_id, plan, amount_usdt, duration_days, tx_hash, status, admin_note, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(100);

    if (!data) {
      setRequests([]);
      return;
    }
    // Fetch profiles separately
    const userIds = [...new Set(data.map((r) => r.user_id))];
    const { data: profs } = await supabase
      .from("profiles")
      .select("user_id, email, display_name")
      .in("user_id", userIds);
    const map = new Map((profs ?? []).map((p) => [p.user_id, p]));
    setRequests(
      data.map((r) => ({
        ...r,
        profiles: map.get(r.user_id) ?? null,
      })),
    );
  };

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  const decide = async (r: PR, decision: "approved" | "rejected") => {
    if (!user) return;
    setBusy(r.id);
    try {
      if (decision === "approved") {
        // Compute new expires_at by stacking on existing active sub if any
        const { data: existing } = await supabase
          .from("subscriptions")
          .select("expires_at")
          .eq("user_id", r.user_id)
          .gt("expires_at", new Date().toISOString())
          .order("expires_at", { ascending: false })
          .limit(1);
        const base =
          existing && existing.length > 0 ? new Date(existing[0].expires_at) : new Date();
        const expires_at = new Date(base.getTime() + r.duration_days * 86400000).toISOString();

        const { error: subErr } = await supabase.from("subscriptions").insert({
          user_id: r.user_id,
          plan: r.plan,
          expires_at,
        });
        if (subErr) throw subErr;
      }

      const { error } = await supabase
        .from("payment_requests")
        .update({
          status: decision,
          admin_note: notes[r.id] ?? null,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", r.id);
      if (error) throw error;

      toast.success(`Request ${decision}`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(null);
    }
  };

  if (loading || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const pending = requests.filter((r) => r.status === "pending");
  const others = requests.filter((r) => r.status !== "pending");

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-banker" />
          <h1 className="font-mono text-2xl font-bold">
            &gt; <span className="text-banker">ADMIN DESK</span>
          </h1>
        </div>

        <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
          Pending requests ({pending.length})
        </h2>
        <div className="mb-8 space-y-3">
          {pending.length === 0 && (
            <Card className="border-dashed border-border bg-transparent">
              <CardContent className="p-6 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                Queue clear
              </CardContent>
            </Card>
          )}
          {pending.map((r) => (
            <Card key={r.id} className="border-banker/30 bg-card/60">
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">
                      {r.profiles?.display_name ?? r.profiles?.email ?? r.user_id.slice(0, 8)}
                    </div>
                    <div className="text-xs text-muted-foreground">{r.profiles?.email}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold">
                      {r.plan} · {r.amount_usdt} USDT
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(r.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="rounded-md border border-border bg-secondary/40 p-2.5">
                  <div className="mb-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    TXID
                  </div>
                  <code className="break-all font-mono text-xs">{r.tx_hash}</code>
                </div>
                <Input
                  placeholder="Optional note for the user…"
                  value={notes[r.id] ?? ""}
                  onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => decide(r, "approved")}
                    disabled={busy === r.id}
                    className="flex-1 bg-bet text-bet-foreground hover:bg-bet/90"
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Approve · grant {r.duration_days}d
                  </Button>
                  <Button
                    onClick={() => decide(r, "rejected")}
                    disabled={busy === r.id}
                    variant="outline"
                    className="border-nobet text-nobet hover:bg-nobet/10"
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
          Recent decisions
        </h2>
        <div className="space-y-2">
          {others.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-md border border-border bg-card/40 px-4 py-2.5 text-sm"
            >
              <div>
                <span className="font-medium">{r.profiles?.email ?? r.user_id.slice(0, 8)}</span>
                <span className="ml-2 text-muted-foreground">
                  {r.plan} · {r.amount_usdt} USDT
                </span>
              </div>
              <span
                className={`font-mono text-[10px] uppercase tracking-wider ${
                  r.status === "approved" ? "text-bet" : "text-nobet"
                }`}
              >
                {r.status}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-md border border-border bg-card/40 p-4 text-xs text-muted-foreground">
          <p className="font-mono">
            Tip: to make a user admin, run this once in the database SQL editor:
          </p>
          <code className="mt-2 block break-all rounded bg-secondary/40 p-2 font-mono text-[11px]">
            INSERT INTO public.user_roles (user_id, role) SELECT id, 'admin' FROM auth.users WHERE email = 'you@example.com';
          </code>
        </div>
      </main>
      <Footer />
    </div>
  );
}
