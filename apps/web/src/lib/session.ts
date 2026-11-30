export const SESSION_COOKIE_NAME = "gt_session_expires_at";
export const TAB_SESSION_KEY = "gt_tab_active";
export const SESSION_DURATION_SECONDS = 4 * 60 * 60; // 4 hours max
export const SESSION_DURATION_MS = SESSION_DURATION_SECONDS * 1000;

export function setBrowserSessionExpiry(): void {
  if (typeof document === "undefined") return;
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  // Omit Max-Age/Expires so the cookie is cleared when the browser closes
  document.cookie = `${SESSION_COOKIE_NAME}=${expiresAt}; Path=/; SameSite=Lax`;
}

export function clearBrowserSessionExpiry(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function isBrowserSessionValid(): boolean {
  if (typeof document === "undefined") return true;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return false;
  const raw = match.split("=")[1];
  const expiresAt = Number(raw);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

export function markTabSessionActive(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(TAB_SESSION_KEY, "1");
}

export function isTabSessionActive(): boolean {
  if (typeof window === "undefined") return true;
  return window.sessionStorage.getItem(TAB_SESSION_KEY) === "1";
}

export function clearTabSessionActive(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(TAB_SESSION_KEY);
}
