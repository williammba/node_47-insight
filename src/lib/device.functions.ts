import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ClaimInput = z.object({
  deviceId: z.string().min(8).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  userAgent: z.string().max(512).optional(),
  deviceToken: z.string().max(256).regex(/^[a-zA-Z0-9_-]*$/).optional(),
});

/**
 * Claim or refresh a device for the authenticated user.
 *
 * SECURITY: The target user_id is taken EXCLUSIVELY from the verified server-side
 * auth context (JWT-backed). The client cannot pass a user_id and cannot spoof one.
 * The middleware `requireSupabaseAuth` rejects any unauthenticated call.
 */
export const claimDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ClaimInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    // Defense-in-depth: enforce that we have a valid uuid from auth context.
    if (!userId || typeof userId !== "string" || userId.length < 10) {
      console.warn("[device] claimDevice rejected — missing/invalid auth userId");
      return { ok: false, status: "error" as const, waitHours: 0, token: "", admin: false };
    }

    // HARD ADMIN BYPASS — checked here in addition to inside the RPC, so an
    // admin can NEVER be locked out even if the RPC behaves unexpectedly,
    // if there is a stale row in user_devices, or during a race condition.
    const { data: adminRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    const callerIsAdmin = Boolean(adminRow);

    const { data: rpcData, error } = await supabaseAdmin.rpc("claim_device", {
      _user_id: userId,
      _device_id: data.deviceId,
      _user_agent: data.userAgent ?? "",
      _device_token: data.deviceToken ?? null,
    });

    if (error) {
      console.error("[device] claim_device RPC failed", error);
      // Admins must never be blocked, even on RPC failure.
      if (callerIsAdmin) {
        return { ok: true, status: "ok" as const, waitHours: 0, token: data.deviceToken ?? "", admin: true };
      }
      return { ok: false, status: "error" as const, waitHours: 0, token: "", admin: false };
    }

    const result = rpcData as {
      status: "ok" | "denied";
      wait_hours: number;
      token?: string;
      admin?: boolean;
    };

    // Admin override: if the caller is admin but the RPC somehow returned denied
    // (stale row, race, etc.), force success and clear any blocking device row.
    if (callerIsAdmin && result.status !== "ok") {
      console.warn("[device] admin override applied — clearing stale device row", { userId });
      await supabaseAdmin.from("user_devices").delete().eq("user_id", userId);
      return { ok: true, status: "ok" as const, waitHours: 0, token: data.deviceToken ?? "", admin: true };
    }

    return {
      ok: result.status === "ok",
      status: result.status,
      waitHours: Number(result.wait_hours ?? 0),
      token: result.token ?? "",
      admin: Boolean(result.admin) || callerIsAdmin,
    };
  });

const StatusInput = z.object({
  deviceId: z.string().min(8).max(128).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  deviceToken: z.string().max(256).regex(/^[a-zA-Z0-9_-]*$/).optional(),
});

export interface DeviceStatus {
  admin: boolean;
  locked: boolean;
  hasDevice: boolean;
  sameDevice: boolean;
  waitHours: number;
  lastSeenAt: string | null;
  userAgent: string | null;
  deviceId: string | null;
}

export const getMyDeviceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => StatusInput.parse(input ?? {}))
  .handler(async ({ data, context }): Promise<DeviceStatus> => {
    const { supabase } = context;
    const { data: rpc, error } = await supabase.rpc("get_device_status", {
      _device_id: data.deviceId ?? undefined,
      _device_token: data.deviceToken ?? undefined,
    });
    if (error) {
      console.error("[device] get_device_status failed", error);
      throw new Error(error.message);
    }
    const r = (rpc ?? {}) as Record<string, unknown>;
    return {
      admin: Boolean(r.admin),
      locked: Boolean(r.locked),
      hasDevice: Boolean(r.has_device),
      sameDevice: Boolean(r.same_device),
      waitHours: Number(r.wait_hours ?? 0),
      lastSeenAt: (r.last_seen_at as string | null) ?? null,
      userAgent: (r.user_agent as string | null) ?? null,
      deviceId: (r.device_id as string | null) ?? null,
    };
  });

const ResetInput = z.object({
  userId: z.string().uuid(),
});

export const adminResetUserDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ResetInput.parse(input))
  .handler(async ({ data, context }) => {
    // Verify caller is admin
    const { data: roleRow, error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleErr) throw new Error(roleErr.message);
    if (!roleRow) throw new Error("Forbidden: admin role required");

    const { error } = await supabaseAdmin
      .from("user_devices")
      .delete()
      .eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export interface AdminDeviceStatus {
  targetAdmin: boolean;
  hasDevice: boolean;
  locked: boolean;
  waitHours: number;
  lastSeenAt: string | null;
  userAgent: string | null;
  deviceId: string | null;
}

export const adminGetUserDeviceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ResetInput.parse(input))
  .handler(async ({ data, context }): Promise<AdminDeviceStatus> => {
    // Verify caller is admin
    const { data: roleRow, error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleErr) throw new Error(roleErr.message);
    if (!roleRow) throw new Error("Forbidden: admin role required");

    // Check if target is admin
    const { data: targetAdminRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId)
      .eq("role", "admin")
      .maybeSingle();
    const targetAdmin = Boolean(targetAdminRow);

    // Read device row directly (service-role bypasses RLS; we already verified caller is admin)
    const { data: device, error: devErr } = await supabaseAdmin
      .from("user_devices")
      .select("device_id, last_seen_at, user_agent, claimed_at")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (devErr) throw new Error(devErr.message);

    if (!device) {
      return {
        targetAdmin,
        hasDevice: false,
        locked: false,
        waitHours: 0,
        lastSeenAt: null,
        userAgent: null,
        deviceId: null,
      };
    }

    // Lock countdown is based on claimed_at (first sign-in), not last activity.
    const hoursSinceClaim =
      (Date.now() - new Date(device.claimed_at).getTime()) / 3_600_000;
    const remaining = targetAdmin || hoursSinceClaim >= 48 ? 0 : Math.round((48 - hoursSinceClaim) * 100) / 100;

    return {
      targetAdmin,
      hasDevice: true,
      locked: remaining > 0,
      waitHours: remaining,
      lastSeenAt: device.last_seen_at,
      userAgent: device.user_agent,
      deviceId: device.device_id,
    };
  });
