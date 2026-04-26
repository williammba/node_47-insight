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

  const enforceDevice = async (uid: string) => {
    if (claimedRef.current === uid) return true;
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
      return true;
    } catch (e) {
      console.error("[device] enforce failed", e);
      return true;
    }
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        const uid = sess.user.id;
        setTimeout(async () => {
          const ok = await enforceDevice(uid);
          if (ok) loadMeta(uid);
        }, 0);
      } else {
        claimedRef.current = null;
        setIsAdmin(false);
        setHasActiveSubscription(false);
        setSubscriptionExpiresAt(null);
        setSubscriptionPlan(null);
      }
    });

    supabase.auth.getSession().then(async ({ data: { session: sess } }) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        const ok = await enforceDevice(sess.user.id);
        if (ok) {
          await loadMeta(sess.user.id);
        }
        setLoading(false);
      } else {
        setLoading(false);
      }
    });

    // Re-check role + subscription when the tab regains focus, so admin
    // promotions/subscription approvals propagate without a full reload.
    // Also re-claim the device to refresh last_seen_at.
    const onFocus = () => {
      supabase.auth.getSession().then(async ({ data: { session: s } }) => {
        if (s?.user) {
          const ok = await enforceDevice(s.user.id);
          if (ok) loadMeta(s.user.id);
        }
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
