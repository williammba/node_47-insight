import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { NavBar, Footer } from "@/components/NavBar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Users,
  Search,
  Sliders,
  Crown,
  ShieldOff,
  Activity,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import {
  listUsers,
  adjustScanUsage,
  grantSubscription,
  revokeSubscription,
  setAdminRole,
  type AdminUserRow,
} from "@/lib/admin.functions";
import {
  adminResetUserDevice,
  adminGetUserDeviceStatus,
  type AdminDeviceStatus,
} from "@/lib/device.functions";
import { Smartphone, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

async function errMsg(e: unknown, fallback: string): Promise<string> {
  if (e instanceof Response) {
    try {
      const body = await e.clone().json();
      return body?.error ?? `${e.status} ${e.statusText}`;
    } catch {
      return `${e.status} ${e.statusText || fallback}`;
    }
  }
  if (e instanceof Error) return e.message;
  return fallback;
}

function formatWaitHours(hours: number): string {
  if (hours <= 0) return "0h";
  if (hours < 1) {
    const mins = Math.max(1, Math.ceil(hours * 60));
    return `${mins} min`;
  }
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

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
  const t = useT();
  const { user, loading, isAdmin, refresh } = useAuth();
  const navigate = useNavigate();

  const listUsersFn = useServerFn(listUsers);
  const adjustScanUsageFn = useServerFn(adjustScanUsage);
  const grantSubFn = useServerFn(grantSubscription);
  const revokeSubFn = useServerFn(revokeSubscription);
  const setAdminFn = useServerFn(setAdminRole);
  const resetDeviceFn = useServerFn(adminResetUserDevice);
  const getDeviceStatusFn = useServerFn(adminGetUserDeviceStatus);

  // Payments
  const [requests, setRequests] = useState<PR[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  // Users
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Dialog state
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [scanCount, setScanCount] = useState("0");
  const [grantDays, setGrantDays] = useState("7");
  const [dialogBusy, setDialogBusy] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState<AdminDeviceStatus | null>(null);
  const [deviceLoading, setDeviceLoading] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const loadPayments = async () => {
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

  const loadUsers = async () => {
    setUsersLoading(true);
    try {
      const res = await listUsersFn();
      setUsers(res?.users ?? []);
    } catch (e) {
      toast.error(await errMsg(e, "Failed to load users"));
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadPayments();
      loadUsers();
    }
  }, [isAdmin]);

  const decide = async (r: PR, decision: "approved" | "rejected") => {
    if (!user) return;
    setBusy(r.id);
    try {
      if (decision === "approved") {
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
      await Promise.all([loadPayments(), loadUsers()]);
    } catch (e) {
      toast.error(await errMsg(e, "Action failed"));
    } finally {
      setBusy(null);
    }
  };

  const openEdit = (u: AdminUserRow) => {
    setEditing(u);
    setScanCount(String(u.scans_today));
    setGrantDays("7");
    setDeviceStatus(null);
  };

  const loadDeviceStatus = async (uid: string) => {
    setDeviceLoading(true);
    try {
      const res = await getDeviceStatusFn({ data: { userId: uid } });
      setDeviceStatus(res);
    } catch (e) {
      toast.error(await errMsg(e, t("admin.deviceCheckFailed")));
      setDeviceStatus(null);
    } finally {
      setDeviceLoading(false);
    }
  };

  useEffect(() => {
    if (editing?.user_id) {
      loadDeviceStatus(editing.user_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.user_id]);

  const saveScanCount = async () => {
    if (!editing) return;
    const n = parseInt(scanCount, 10);
    if (Number.isNaN(n) || n < 0) {
      toast.error("Enter a valid number");
      return;
    }
    setDialogBusy(true);
    try {
      await adjustScanUsageFn({ data: { userId: editing.user_id, count: n } });
      toast.success(`Scan count set to ${n}`);
      await loadUsers();
      setEditing((prev) => (prev ? { ...prev, scans_today: n } : prev));
    } catch (e) {
      toast.error(await errMsg(e, "Failed"));
    } finally {
      setDialogBusy(false);
    }
  };

  const grantSub = async () => {
    if (!editing) return;
    const d = parseInt(grantDays, 10);
    if (Number.isNaN(d) || d < 1) {
      toast.error("Enter valid days");
      return;
    }
    setDialogBusy(true);
    try {
      const res = await grantSubFn({ data: { userId: editing.user_id, days: d } });
      toast.success(`Granted ${d} day(s) — expires ${new Date(res.expires_at).toLocaleString()}`);
      await loadUsers();
      const updated = (await listUsersFn())?.users?.find((x) => x.user_id === editing.user_id);
      if (updated) setEditing(updated);
    } catch (e) {
      toast.error(await errMsg(e, "Failed"));
    } finally {
      setDialogBusy(false);
    }
  };

  const revokeSub = async () => {
    if (!editing) return;
    if (!confirm("Revoke active subscription for this user?")) return;
    setDialogBusy(true);
    try {
      await revokeSubFn({ data: { userId: editing.user_id } });
      toast.success("Subscription revoked");
      await loadUsers();
      setEditing((prev) => (prev ? { ...prev, active_subscription: null } : prev));
    } catch (e) {
      toast.error(await errMsg(e, "Failed"));
    } finally {
      setDialogBusy(false);
    }
  };

  const toggleAdmin = async (target: AdminUserRow) => {
    const next = !target.is_admin;
    if (!confirm(`${next ? "Grant" : "Revoke"} admin role for ${target.email ?? target.user_id}?`))
      return;
    try {
      await setAdminFn({ data: { userId: target.user_id, isAdmin: next } });
      toast.success(`Admin role ${next ? "granted" : "revoked"}`);
      await loadUsers();
      if (editing?.user_id === target.user_id) {
        setEditing((p) => (p ? { ...p, is_admin: next } : p));
      }
      if (target.user_id === user?.id) await refresh();
    } catch (e) {
      toast.error(await errMsg(e, "Failed"));
    }
  };

  const resetDevice = async () => {
    if (!editing) return;
    const label = editing.email ?? editing.user_id;
    let summary = "";
    if (deviceStatus?.targetAdmin) {
      summary = ` (${t("admin.deviceTargetAdmin")})`;
    } else if (!deviceStatus?.hasDevice) {
      summary = ` (${t("admin.deviceNone")})`;
    } else if (deviceStatus.locked) {
      summary = ` — ${t("admin.deviceLocked")} ${formatWaitHours(deviceStatus.waitHours)}.`;
    } else {
      summary = ` — ${t("admin.deviceFree")}`;
    }
    if (!confirm(`${t("admin.deviceResetConfirm")}\n\n${label}${summary}\n\n${t("admin.deviceResetHelp")}`))
      return;
    setDialogBusy(true);
    try {
      await resetDeviceFn({ data: { userId: editing.user_id } });
      toast.success(t("admin.deviceResetDone"));
      await loadDeviceStatus(editing.user_id);
    } catch (e) {
      toast.error(await errMsg(e, "Échec de la réinitialisation"));
    } finally {
      setDialogBusy(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen">
        <NavBar />
        <main className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-nobet/40 bg-nobet/10">
            <Lock className="h-7 w-7 text-nobet" />
          </div>
          <h1 className="font-mono text-2xl font-bold uppercase tracking-tight">
            {t("admin.accessDenied")}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t("admin.accessDeniedBody1")}{" "}
            <span className="font-mono text-foreground">admin</span>
            {t("admin.accessDeniedBody2")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate({ to: "/" })} className="gradient-signal text-primary-foreground">
              {t("admin.return")}
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await refresh();
                toast.success(t("nav.accessResynced"));
              }}
            >
              {t("nav.refreshAccess")}
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const pending = requests.filter((r) => r.status === "pending");
  const others = requests.filter((r) => r.status !== "pending");

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      (u.email ?? "").toLowerCase().includes(s) ||
      (u.display_name ?? "").toLowerCase().includes(s) ||
      u.user_id.toLowerCase().includes(s)
    );
  });

  const totals = {
    users: users.length,
    active: users.filter((u) => u.active_subscription).length,
    scansToday: users.reduce((acc, u) => acc + u.scans_today, 0),
    scansTotal: users.reduce((acc, u) => acc + u.scans_total, 0),
  };

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className="mx-auto max-w-6xl px-3 py-6 sm:px-4 sm:py-8">
        <div className="mb-6 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 shrink-0 text-banker" />
          <h1 className="truncate font-mono text-xl font-bold sm:text-2xl">
            &gt; <span className="text-banker">{t("admin.deskTitle")}</span>
          </h1>
        </div>

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label={t("admin.users")} value={totals.users} icon={<Users className="h-4 w-4" />} />
          <StatCard
            label={t("admin.activeSubs")}
            value={totals.active}
            icon={<Crown className="h-4 w-4 text-banker" />}
          />
          <StatCard
            label={t("admin.scansToday")}
            value={totals.scansToday}
            icon={<Activity className="h-4 w-4 text-primary" />}
          />
          <StatCard
            label={t("admin.scansTotal")}
            value={totals.scansTotal}
            icon={<Activity className="h-4 w-4" />}
          />
        </div>

        <Tabs defaultValue="users" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="users">
              <Users className="mr-1.5 h-4 w-4" /> {t("admin.tabUsers")}
            </TabsTrigger>
            <TabsTrigger value="payments">
              <Wallet /> {t("admin.tabPayments")} {pending.length > 0 && `(${pending.length})`}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={t("admin.searchPlaceholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button variant="outline" onClick={loadUsers} disabled={usersLoading}>
                {usersLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.refresh")}
              </Button>
            </div>

            {usersLoading && users.length === 0 ? (
              <Card className="border-dashed border-border bg-transparent">
                <CardContent className="flex items-center justify-center p-10">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </CardContent>
              </Card>
            ) : filteredUsers.length === 0 ? (
              <Card className="border-dashed border-border bg-transparent">
                <CardContent className="p-6 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                  {t("admin.noUsers")}
                </CardContent>
              </Card>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-secondary/40 text-left font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">{t("admin.thUser")}</th>
                      <th className="px-3 py-2.5">{t("admin.thSub")}</th>
                      <th className="px-3 py-2.5 text-center">{t("admin.thScans")}</th>
                      <th className="px-3 py-2.5 text-center">{t("admin.thRole")}</th>
                      <th className="px-3 py-2.5 text-right">{t("admin.thActions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr
                        key={u.user_id}
                        className="border-t border-border hover:bg-card/40"
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-medium">
                            {u.display_name ?? u.email ?? u.user_id.slice(0, 8)}
                          </div>
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          {u.active_subscription ? (
                            <div>
                              <div className="font-mono text-xs text-bet">
                                {u.active_subscription.plan}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {t("admin.until")} {new Date(u.active_subscription.expires_at).toLocaleDateString()}
                              </div>
                            </div>
                          ) : (
                            <span className="font-mono text-xs text-nobet">{t("admin.none")}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono text-xs">
                          <span
                            className={
                              u.scans_today >= 2 ? "text-nobet" : "text-foreground"
                            }
                          >
                            {u.scans_today}
                          </span>
                          <span className="text-muted-foreground"> / {u.scans_total}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {u.is_admin ? (
                            <span className="inline-flex items-center gap-1 rounded border border-banker/40 bg-banker/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-banker">
                              <ShieldCheck className="h-3 w-3" /> {t("admin.adminLabel")}
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              {t("admin.userLabel")}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <Button size="sm" variant="outline" onClick={() => openEdit(u)}>
                            <Sliders className="mr-1.5 h-3.5 w-3.5" />
                            {t("admin.manage")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="payments" className="space-y-6">
            <div>
              <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                {t("admin.pending")} ({pending.length})
              </h2>
              <div className="space-y-3">
                {pending.length === 0 && (
                  <Card className="border-dashed border-border bg-transparent">
                    <CardContent className="p-6 text-center font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                      {t("admin.queueClear")}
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
                        placeholder={t("admin.optionalNote")}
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
                          {t("admin.approve")} {r.duration_days}d
                        </Button>
                        <Button
                          onClick={() => decide(r, "rejected")}
                          disabled={busy === r.id}
                          variant="outline"
                          className="border-nobet text-nobet hover:bg-nobet/10"
                        >
                          <XCircle className="mr-2 h-4 w-4" />
                          {t("admin.reject")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div>
              <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                {t("admin.recentDecisions")}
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
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Manage user dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="flex max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 sm:w-full">
          <DialogHeader className="border-b border-border px-6 pb-4 pt-6">
            <DialogTitle className="font-mono">
              &gt; {t("admin.manageUser")}
            </DialogTitle>
            <DialogDescription>
              {editing?.display_name ?? editing?.email ?? editing?.user_id}
              {editing?.email && editing.display_name && (
                <span className="block text-xs">{editing.email}</span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4">

          {editing && (
            <div className="space-y-5 py-2">
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {t("admin.subscription")}
                  </Label>
                  {editing.active_subscription ? (
                    <span className="font-mono text-[11px] text-bet">
                      {t("admin.subActive")}{" "}
                      {new Date(editing.active_subscription.expires_at).toLocaleDateString()}
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-nobet">{t("admin.subInactive")}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    value={grantDays}
                    onChange={(e) => setGrantDays(e.target.value)}
                    className="w-20 sm:w-24"
                  />
                  <span className="text-sm text-muted-foreground">{t("admin.days")}</span>
                  <Button
                    onClick={grantSub}
                    disabled={dialogBusy}
                    className="ml-auto bg-bet text-bet-foreground hover:bg-bet/90"
                    size="sm"
                  >
                    <Crown className="mr-1.5 h-3.5 w-3.5" />
                    {t("admin.grantExtend")}
                  </Button>
                  {editing.active_subscription && (
                    <Button
                      onClick={revokeSub}
                      disabled={dialogBusy}
                      variant="outline"
                      size="sm"
                      className="border-nobet text-nobet hover:bg-nobet/10"
                    >
                      {t("admin.revoke")}
                    </Button>
                  )}
                </div>
              </section>

              <section className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  {t("admin.scansLimit")}
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={999}
                    value={scanCount}
                    onChange={(e) => setScanCount(e.target.value)}
                    className="w-24"
                  />
                  <Button
                    onClick={saveScanCount}
                    disabled={dialogBusy}
                    size="sm"
                    variant="outline"
                  >
                    {t("admin.setCount")}
                  </Button>
                  <Button
                    onClick={() => {
                      setScanCount("0");
                      setTimeout(saveScanCount, 0);
                    }}
                    disabled={dialogBusy}
                    size="sm"
                    variant="ghost"
                  >
                    {t("admin.resetZero")}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t("admin.scanHelp")}
                </p>
              </section>

              <section className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  {t("admin.role")}
                </Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm">
                    {t("admin.currently")}{" "}
                    <span className={editing.is_admin ? "text-banker" : "text-muted-foreground"}>
                      {editing.is_admin ? t("admin.adminLabel") : t("admin.userLabel")}
                    </span>
                  </span>
                  <Button
                    onClick={() => toggleAdmin(editing)}
                    disabled={dialogBusy || editing.user_id === user.id}
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                  >
                    {editing.is_admin ? (
                      <>
                        <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
                        {t("admin.revokeAdmin")}
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                        {t("admin.grantAdmin")}
                      </>
                    )}
                  </Button>
                </div>
                {editing.user_id === user.id && (
                  <p className="text-[11px] text-muted-foreground">
                    {t("admin.cantChangeSelf")}
                  </p>
                )}
              </section>

              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {t("admin.deviceSection")}
                  </Label>
                  <Button
                    onClick={() => editing && loadDeviceStatus(editing.user_id)}
                    disabled={deviceLoading}
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${deviceLoading ? "animate-spin" : ""}`} />
                    <span className="ml-1.5 text-[11px]">{t("admin.deviceRefresh")}</span>
                  </Button>
                </div>

                <div className="rounded-md border border-border bg-secondary/20 p-3 text-sm">
                  {deviceLoading && !deviceStatus ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span className="text-[12px]">{t("admin.deviceLoading")}</span>
                    </div>
                  ) : deviceStatus?.targetAdmin ? (
                    <div className="flex items-start gap-2 text-banker">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="text-[12px]">{t("admin.deviceTargetAdmin")}</span>
                    </div>
                  ) : !deviceStatus?.hasDevice ? (
                    <div className="flex items-start gap-2 text-muted-foreground">
                      <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="text-[12px]">{t("admin.deviceNone")}</span>
                    </div>
                  ) : deviceStatus.locked ? (
                    <div className="space-y-1.5">
                      <div className="flex items-start gap-2 text-nobet">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="text-[12px]">
                          {t("admin.deviceLocked")}{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {formatWaitHours(deviceStatus.waitHours)}
                          </span>
                        </span>
                      </div>
                      {deviceStatus.lastSeenAt && (
                        <div className="ml-6 text-[11px] text-muted-foreground">
                          {t("admin.deviceLastSeen")}: {new Date(deviceStatus.lastSeenAt).toLocaleString()}
                        </div>
                      )}
                      {deviceStatus.userAgent && (
                        <div className="ml-6 truncate text-[11px] text-muted-foreground" title={deviceStatus.userAgent}>
                          {t("admin.deviceUA")}: {deviceStatus.userAgent}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-start gap-2 text-bet">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span className="text-[12px]">{t("admin.deviceFree")}</span>
                      </div>
                      {deviceStatus.lastSeenAt && (
                        <div className="ml-6 text-[11px] text-muted-foreground">
                          {t("admin.deviceLastSeen")}: {new Date(deviceStatus.lastSeenAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end">
                  <Button
                    onClick={resetDevice}
                    disabled={dialogBusy || deviceStatus?.targetAdmin || !deviceStatus?.hasDevice}
                    variant="outline"
                    size="sm"
                    className="border-banker/40 text-banker hover:bg-banker/10 disabled:opacity-50"
                  >
                    <Smartphone className="mr-1.5 h-3.5 w-3.5" />
                    {t("admin.deviceResetBtn")}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t("admin.deviceResetHelp")}
                </p>
              </section>
            </div>
          )}
          </div>

          <DialogFooter className="border-t border-border bg-background/95 px-6 py-3">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <Card className="border-border bg-card/60">
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {label}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold">{value}</div>
        </div>
        <div className="rounded-md border border-border bg-secondary/40 p-2">{icon}</div>
      </CardContent>
    </Card>
  );
}

function Wallet() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mr-1.5 h-4 w-4"
    >
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  );
}
