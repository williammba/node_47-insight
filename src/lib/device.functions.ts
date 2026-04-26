import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ClaimInput = z.object({
  deviceId: z.string().min(8).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  userAgent: z.string().max(512).optional(),
  deviceToken: z.string().max(256).regex(/^[a-zA-Z0-9_-]*$/).optional(),
});

export const claimDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ClaimInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    const { data: rpcData, error } = await supabaseAdmin.rpc("claim_device", {
      _user_id: userId,
      _device_id: data.deviceId,
      _user_agent: data.userAgent ?? "",
      _device_token: data.deviceToken ?? null,
    });

    if (error) {
      console.error("[device] claim_device RPC failed", error);
      return { ok: false, status: "error" as const, waitHours: 0, token: "" };
    }

    const result = rpcData as {
      status: "ok" | "denied";
      wait_hours: number;
      token?: string;
      admin?: boolean;
    };
    return {
      ok: result.status === "ok",
      status: result.status,
      waitHours: Number(result.wait_hours ?? 0),
      token: result.token ?? "",
      admin: Boolean(result.admin),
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
