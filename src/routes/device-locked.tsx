import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Lock, RefreshCw, Home, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LogoMark } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useT } from "@/lib/i18n";
import { claimDevice } from "@/lib/device.functions";
import { getOrCreateDeviceId, getUserAgent, getDeviceToken, setDeviceToken } from "@/lib/device";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const STORAGE_KEY = "node47.deviceLock";

interface StoredLock {
  unlockAt: number; // epoch ms when device can sign in again
  deviceId: string;
}

function readStoredLock(): StoredLock | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLock;
    if (typeof parsed.unlockAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredLock(waitHours: number) {
  if (typeof window === "undefined") return;
  try {
    const data: StoredLock = {
      unlockAt: Date.now() + Math.max(0, waitHours) * 3_600_000,
      deviceId: getOrCreateDeviceId(),
    };
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function clearStoredLock() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export const Route = createFileRoute("/device-locked")({
  component: DeviceLockedPage,
});

function formatCountdown(ms: number): { h: string; m: string; s: string } {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    h: String(h).padStart(2, "0"),
    m: String(m).padStart(2, "0"),
    s: String(s).padStart(2, "0"),
  };
}

function DeviceLockedPage() {
  const t = useT();
  const navigate = useNavigate();
  const claimFn = useServerFn(claimDevice);
  const [unlockAt, setUnlockAt] = useState<number>(() => readStoredLock()?.unlockAt ?? Date.now());
  const [now, setNow] = useState<number>(Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const tickRef = useRef<number | null>(null);

  // Restore device id from storage
  const deviceId = (typeof window !== "undefined" ? getOrCreateDeviceId() : "");
  const shortFp = deviceId ? `${deviceId.slice(0, 8)}…${deviceId.slice(-6)}` : "—";

  useEffect(() => {
    tickRef.current = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, []);

  // If no lock info present, send user back home
  useEffect(() => {
    const stored = readStoredLock();
    if (!stored) {
      navigate({ to: "/" });
    }
  }, [navigate]);

  const remainingMs = Math.max(0, unlockAt - now);
  const { h, m, s } = formatCountdown(remainingMs);
  const isUnlocked = remainingMs <= 0;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      // If a session still exists, retry the device claim against the server.
      // This both gives the user a chance to unlock immediately AND resyncs the
      // remaining time with server truth.
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session) {
        const res = await claimFn({
          data: {
            deviceId: getOrCreateDeviceId(),
            userAgent: getUserAgent(),
            deviceToken: getDeviceToken() || undefined,
          },
        });

        if (res.ok) {
          if (res.token) setDeviceToken(res.token);
          clearStoredLock();
          toast.success(t("deviceLocked.unlocked"));
          navigate({ to: "/" });
          return;
        }

        // Still locked — resync countdown with server-truth.
        writeStoredLock(res.waitHours);
        setUnlockAt(Date.now() + Math.max(0, res.waitHours) * 3_600_000);
        toast.info(t("deviceLocked.refreshed"));
        return;
      }

      // No active session — just re-read the stored unlock time so the user
      // sees the live remaining countdown clearly.
      const stored = readStoredLock();
      if (stored) setUnlockAt(stored.unlockAt);
      setNow(Date.now());
      toast.info(t("deviceLocked.refreshed"));
    } catch (e) {
      console.error("[device-locked] refresh failed", e);
      toast.error(t("deviceLocked.refreshError"));
    } finally {
      setRefreshing(false);
    }
  }, [claimFn, navigate, t]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-3 flex justify-end">
          <LanguageSwitcher />
        </div>
        <Link to="/" className="mb-8 flex flex-col items-center gap-3">
          <LogoMark size={56} />
          <div className="text-center">
            <div className="font-mono text-2xl font-bold">
              NODE<span className="text-primary">_47</span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              Scan · Validate · Proceed
            </div>
          </div>
        </Link>

        <Card className="border-nobet/40 bg-nobet/5 shadow-card backdrop-blur">
          <CardContent className="space-y-5 p-6">
            <div className="flex items-start gap-3">
              <div className="rounded-lg border border-nobet/40 bg-nobet/10 p-2.5">
                <Lock className="h-5 w-5 text-nobet" />
              </div>
              <div className="flex-1">
                <div className="font-mono text-xs uppercase tracking-wider text-nobet">
                  {t("device.lockedTitle")}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("deviceLocked.body")}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card/60 p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                {t("deviceLocked.timeRemaining")}
              </div>
              <div className="mt-2 flex items-end justify-center gap-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                <div className="flex flex-col items-center">
                  <span>{h}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">h</span>
                </div>
                <span className="pb-4 text-muted-foreground">:</span>
                <div className="flex flex-col items-center">
                  <span>{m}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">min</span>
                </div>
                <span className="pb-4 text-muted-foreground">:</span>
                <div className="flex flex-col items-center">
                  <span>{s}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">sec</span>
                </div>
              </div>
              {isUnlocked && (
                <p className="mt-3 text-center text-xs text-bet">
                  {t("deviceLocked.canRetryNow")}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-border bg-background/40 p-3">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                <Smartphone className="h-3.5 w-3.5" />
                {t("deviceLocked.thisDevice")}
              </div>
              <p className="mt-1 break-all font-mono text-xs text-foreground" title={deviceId}>
                {shortFp}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                onClick={handleRefresh}
                disabled={refreshing}
                className="w-full gradient-signal text-primary-foreground"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? t("deviceLocked.checking") : t("deviceLocked.refresh")}
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate({ to: "/" })}
                className="w-full"
              >
                <Home className="mr-2 h-4 w-4" />
                {t("deviceLocked.backHome")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
