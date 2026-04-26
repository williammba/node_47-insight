const KEY_ID = "node47.deviceId";
const KEY_TOKEN = "node47.deviceToken";

function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
}

export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(KEY_ID);
    if (!id || !/^[a-zA-Z0-9_-]{8,128}$/.test(id)) {
      id = genId();
      window.localStorage.setItem(KEY_ID, id);
    }
    return id;
  } catch {
    return genId();
  }
}

export function getDeviceToken(): string {
  if (typeof window === "undefined") return "";
  try {
    const t = window.localStorage.getItem(KEY_TOKEN) ?? "";
    return /^[a-zA-Z0-9_-]*$/.test(t) ? t : "";
  } catch {
    return "";
  }
}

export function setDeviceToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(KEY_TOKEN, token);
  } catch {}
}

export function clearDeviceToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY_TOKEN);
  } catch {}
}

export function getUserAgent(): string {
  if (typeof navigator === "undefined") return "";
  return (navigator.userAgent ?? "").slice(0, 500);
}
