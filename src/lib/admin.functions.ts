import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function assertAdmin(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) {
    throw new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!data) {
    throw new Response(
      JSON.stringify({ error: "Forbidden: admin role required" }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
}

export interface AdminUserRow {
  user_id: string;
  email: string | null;
  display_name: string | null;
  created_at: string;
  is_admin: boolean;
  active_subscription: {
    plan: string;
    expires_at: string;
  } | null;
  scans_today: number;
  scans_total: number;
  daily_limit_override: number | null;
}

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);

    const today = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();

    const [{ data: profiles }, { data: roles }, { data: subs }, { data: usageToday }, { data: usageAll }] =
      await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("user_id, email, display_name, created_at")
          .order("created_at", { ascending: false })
          .limit(500),
        supabaseAdmin.from("user_roles").select("user_id, role").eq("role", "admin"),
        supabaseAdmin
          .from("subscriptions")
          .select("user_id, plan, expires_at")
          .gt("expires_at", nowIso)
          .order("expires_at", { ascending: false }),
        supabaseAdmin.from("scan_usage").select("user_id, count").eq("usage_date", today),
        supabaseAdmin.from("scan_usage").select("user_id, count"),
      ]);

    const adminSet = new Set((roles ?? []).map((r) => r.user_id));
    const subMap = new Map<string, { plan: string; expires_at: string }>();
    for (const s of subs ?? []) {
      if (!subMap.has(s.user_id)) subMap.set(s.user_id, { plan: s.plan, expires_at: s.expires_at });
    }
    const todayMap = new Map((usageToday ?? []).map((u) => [u.user_id, u.count]));
    const totalMap = new Map<string, number>();
    for (const u of usageAll ?? []) {
      totalMap.set(u.user_id, (totalMap.get(u.user_id) ?? 0) + (u.count ?? 0));
    }

    const rows: AdminUserRow[] = (profiles ?? []).map((p) => ({
      user_id: p.user_id,
      email: p.email,
      display_name: p.display_name,
      created_at: p.created_at,
      is_admin: adminSet.has(p.user_id),
      active_subscription: subMap.get(p.user_id) ?? null,
      scans_today: todayMap.get(p.user_id) ?? 0,
      scans_total: totalMap.get(p.user_id) ?? 0,
      daily_limit_override: null,
    }));

    return { users: rows };
  });

export const adjustScanUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; count: number }) => {
    if (!input.userId) throw new Error("userId required");
    if (!Number.isInteger(input.count) || input.count < 0 || input.count > 999) {
      throw new Error("count must be integer 0–999");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const today = new Date().toISOString().slice(0, 10);

    const { error } = await supabaseAdmin
      .from("scan_usage")
      .upsert(
        { user_id: data.userId, usage_date: today, count: data.count, updated_at: new Date().toISOString() },
        { onConflict: "user_id,usage_date" },
      );
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const grantSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; days: number; plan?: string }) => {
    if (!input.userId) throw new Error("userId required");
    if (!Number.isInteger(input.days) || input.days < 1 || input.days > 3650) {
      throw new Error("days must be 1–3650");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);

    // Stack on existing active sub if any
    const { data: existing } = await supabaseAdmin
      .from("subscriptions")
      .select("expires_at")
      .eq("user_id", data.userId)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: false })
      .limit(1);

    const base = existing && existing.length > 0 ? new Date(existing[0].expires_at) : new Date();
    const expires_at = new Date(base.getTime() + data.days * 86400000).toISOString();

    const { error } = await supabaseAdmin.from("subscriptions").insert({
      user_id: data.userId,
      plan: data.plan ?? `manual_${data.days}d`,
      expires_at,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const, expires_at };
  });

export const revokeSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => {
    if (!input.userId) throw new Error("userId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);

    // Expire all active subs by setting expires_at to now
    const nowIso = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("subscriptions")
      .update({ expires_at: nowIso })
      .eq("user_id", data.userId)
      .gt("expires_at", nowIso);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const setAdminRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; isAdmin: boolean }) => {
    if (!input.userId) throw new Error("userId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    if (data.userId === context.userId && !data.isAdmin) {
      throw new Error("You cannot remove your own admin role.");
    }

    if (data.isAdmin) {
      const { error } = await supabaseAdmin
        .from("user_roles")
        .upsert({ user_id: data.userId, role: "admin" }, { onConflict: "user_id,role" });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", "admin");
      if (error) throw new Error(error.message);
    }
    return { ok: true as const };
  });
