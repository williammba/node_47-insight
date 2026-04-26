const KEY = "node47.deviceId";

function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
}

export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id || !/^[a-zA-Z0-9_-]{8,128}$/.test(id)) {
      id = genId();
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return genId();
  }
}

export function getUserAgent(): string {
  if (typeof navigator === "undefined") return "";
  return (navigator.userAgent ?? "").slice(0, 500);
}
