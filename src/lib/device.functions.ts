import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ClaimInput = z.object({
  deviceId: z.string().min(8).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  userAgent: z.string().max(512).optional(),
});

export const claimDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ClaimInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    const { data: rpcData, error } = await supabaseAdmin.rpc("claim_device", {
      _user_id: userId,
      _device_id: data.deviceId,
      _user_agent: data.userAgent ?? null,
    });

    if (error) {
      console.error("[device] claim_device RPC failed", error);
      return { ok: false, status: "error" as const, waitHours: 0 };
    }

    const result = rpcData as { status: "ok" | "denied"; wait_hours: number };
    return {
      ok: result.status === "ok",
      status: result.status,
      waitHours: Number(result.wait_hours ?? 0),
    };
  });
