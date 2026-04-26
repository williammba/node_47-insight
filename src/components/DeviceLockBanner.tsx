import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import {
  getMyDeviceStatus,
  type DeviceStatus,
} from "@/lib/device.functions";
import { getOrCreateDeviceId, getDeviceToken } from "@/lib/device";
import { Smartphone, ShieldCheck, Lock, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function formatWait(hours: number): string {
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

export function DeviceLockBanner({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const { user } = useAuth();
  const fn = useServerFn(getMyDeviceStatus);
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fn({
        data: {
          deviceId: getOrCreateDeviceId(),
          deviceToken: getDeviceToken() || undefined,
        },
      });
      setStatus(res);
    } catch (e) {
      console.error("[device] status load failed", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // No background polling: re-fetch only via the manual refresh button
    // or when the component is remounted (route change). Keeps the UI fast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user || !status) return null;

  // Admin: bypass message (only show in non-compact / explicit page)
  if (status.admin) {
    if (compact) return null;
    return (
      <div className="flex items-start gap-3 rounded-lg border border-banker/40 bg-banker/10 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-banker" />
        <div className="flex-1 text-sm">
          <div className="font-mono text-xs uppercase tracking-wider text-banker">
            {t("device.adminTitle")}
          </div>
          <p className="mt-1 text-muted-foreground">{t("device.adminBody")}</p>
        </div>
      </div>
    );
  }

  if (status.locked) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-nobet/40 bg-nobet/10 p-4">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-nobet" />
        <div className="flex-1 text-sm">
          <div className="font-mono text-xs uppercase tracking-wider text-nobet">
            {t("device.lockedTitle")}
          </div>
          <p className="mt-1 text-muted-foreground">
            {t("device.lockedBody")}{" "}
            <span className="font-mono font-medium text-foreground">
              {formatWait(status.waitHours)}
            </span>
            .
          </p>
          {!compact && status.lastSeenAt && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {t("device.lastSeen")}: {new Date(status.lastSeenAt).toLocaleString()}
            </p>
          )}
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={load}
          disabled={loading}
          className="shrink-0"
          aria-label={t("common.refresh")}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>
    );
  }

  // Not locked — show fingerprint of the bound device + remaining time before switch is allowed
  if (compact) return null;

  const currentDeviceId = getOrCreateDeviceId();
  const shownFingerprint = status.deviceId ?? currentDeviceId;
  const shortFp = shownFingerprint
    ? `${shownFingerprint.slice(0, 8)}…${shownFingerprint.slice(-6)}`
    : "—";

  return (
    <div className="flex items-start gap-3 rounded-lg border border-bet/30 bg-bet/5 p-4">
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-bet" />
      <div className="flex-1 text-sm">
        <div className="font-mono text-xs uppercase tracking-wider text-bet">
          {t("device.okTitle")}
        </div>

        {status.hasDevice ? (
          <>
            <div className="mt-2 flex items-center gap-2">
              <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                {t("device.fingerprint")}
              </span>
            </div>
            <p
              className="mt-1 break-all font-mono text-xs text-foreground"
              title={shownFingerprint ?? undefined}
            >
              {shortFp}
            </p>

            <p className="mt-2 text-muted-foreground">
              {status.waitHours > 0 ? (
                <>
                  {t("device.switchIn")}{" "}
                  <span className="font-mono font-medium text-foreground">
                    {formatWait(status.waitHours)}
                  </span>
                  .
                </>
              ) : (
                t("device.canSwitchNow")
              )}
            </p>

            {status.lastSeenAt && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t("device.lastSeen")}: {new Date(status.lastSeenAt).toLocaleString()}
              </p>
            )}
          </>
        ) : (
          <p className="mt-1 text-muted-foreground">{t("device.noDeviceFingerprint")}</p>
        )}
      </div>
      <Button
        size="sm"
        variant="ghost"
        onClick={load}
        disabled={loading}
        className="shrink-0"
        aria-label={t("common.refresh")}
      >
        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
      </Button>
    </div>
  );
}
