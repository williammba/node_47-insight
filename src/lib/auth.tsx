import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";
import { claimDevice } from "@/lib/device.functions";
import {
  getOrCreateDeviceId,
  getUserAgent,
  getDeviceToken,
  setDeviceToken,
  clearDeviceToken,
} from "@/lib/device";
import { toast } from "sonner";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
  subscriptionExpiresAt: string | null;
  subscriptionPlan: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [subscriptionExpiresAt, setSubscriptionExpiresAt] = useState<string | null>(null);
  const [subscriptionPlan, setSubscriptionPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMeta = async (uid: string) => {
    const [{ data: roles }, { data: subs }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase
        .from("subscriptions")
        .select("expires_at, plan")
        .eq("user_id", uid)
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: false })
        .limit(1),
    ]);
    setIsAdmin((roles ?? []).some((r) => r.role === "admin"));
    if (subs && subs.length > 0) {
      setHasActiveSubscription(true);
      setSubscriptionExpiresAt(subs[0].expires_at);
      setSubscriptionPlan(subs[0].plan ?? null);
    } else {
      setHasActiveSubscription(false);
      setSubscriptionExpiresAt(null);
      setSubscriptionPlan(null);
    }
  };

  const refresh = async () => {
    if (user) await loadMeta(user.id);
  };

  const claimedRef = useRef<string | null>(null);
  const lastClaimAtRef = useRef<number>(0);

  // Re-claim at most once every 10 minutes (skip on tab focus spam).
  const CLAIM_THROTTLE_MS = 10 * 60_000;

  const enforceDevice = async (uid: string, opts: { force?: boolean } = {}) => {
    const now = Date.now();
    if (
      !opts.force &&
      claimedRef.current === uid &&
      now - lastClaimAtRef.current < CLAIM_THROTTLE_MS
    ) {
      return true;
    }
    try {
      const deviceId = getOrCreateDeviceId();
      const userAgent = getUserAgent();
      const deviceToken = getDeviceToken();
      const res = await claimDevice({ data: { deviceId, userAgent, deviceToken } });
      if (!res.ok) {
        if (res.status === "denied") {
          // Persist lock info so the dedicated screen can render its countdown.
          try {
            const unlockAt = Date.now() + Math.max(0, res.waitHours) * 3_600_000;
            window.sessionStorage.setItem(
              "node47.deviceLock",
              JSON.stringify({ unlockAt, deviceId })
            );
          } catch {}
          clearDeviceToken();
          await supabase.auth.signOut();
          // Redirect to the persistent lock screen (countdown + refresh + home).
          if (typeof window !== "undefined" && window.location.pathname !== "/device-locked") {
            window.location.replace("/device-locked");
          }
          return false;
        }
        // Transient/server error: do NOT log the user out, do NOT show a misleading lock message.
        console.warn("[device] claim returned non-ok status, allowing session", res);
        toast.error("Vérification de l'appareil indisponible. Réessayez dans un instant.", { duration: 5000 });
        return true;
      }
      // Persist server-issued signed token so future claims can prove identity.
      // If localStorage is cleared, this token is lost and the device is auto-invalidated.
      if (res.token) setDeviceToken(res.token);
      claimedRef.current = uid;
      lastClaimAtRef.current = Date.now();
      return true;
    } catch (e) {
      console.error("[device] enforce failed", e);
      return true;
    }
  };

  useEffect(() => {
    let bootstrapped = false;

    const handleSession = async (sess: Session | null, source: "init" | "auth-event") => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        const uid = sess.user.id;
        // Skip the redundant enforce on the auth-event that fires right after init.
        if (source === "auth-event" && claimedRef.current === uid) {
          if (source === "auth-event") loadMeta(uid);
          return;
        }
        const ok = await enforceDevice(uid);
        if (ok) loadMeta(uid);
      } else {
        claimedRef.current = null;
        lastClaimAtRef.current = 0;
        setIsAdmin(false);
        setHasActiveSubscription(false);
        setSubscriptionExpiresAt(null);
        setSubscriptionPlan(null);
      }
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      // Defer to next tick so we never block the auth callback.
      setTimeout(() => {
        if (!bootstrapped) return; // initial load handles it
        handleSession(sess, "auth-event");
      }, 0);
    });

    supabase.auth.getSession().then(async ({ data: { session: sess } }) => {
      await handleSession(sess, "init");
      bootstrapped = true;
      setLoading(false);
    });

    // Re-check role + subscription when the tab regains focus.
    // Throttle to avoid hammering the server: only re-load metadata
    // if it's been more than 60s since last focus refresh.
    let lastFocusAt = 0;
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusAt < 60_000) return;
      lastFocusAt = now;
      supabase.auth.getSession().then(({ data: { session: s } }) => {
        if (s?.user) loadMeta(s.user.id);
      });
    };
    window.addEventListener("focus", onFocus);

    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{ user, session, isAdmin, hasActiveSubscription, subscriptionExpiresAt, subscriptionPlan, loading, signOut, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
