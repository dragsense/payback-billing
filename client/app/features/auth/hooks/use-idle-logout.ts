import { useEffect } from "react";
import { getAppConfig } from "~/config";
import { useLogout } from "./use-session";

const IDLE_MS = getAppConfig().idleLogoutMinutes * 60_000;
/** Last interaction in any tab — shared, so a busy tab keeps the others alive. */
const STORAGE_KEY = "auth:last-activity";
/** Activity is written at most this often (mousemove fires constantly). */
const WRITE_THROTTLE_MS = 5_000;
const CHECK_EVERY_MS = 30_000;
const ACTIVITY_EVENTS = [
  "mousedown",
  "mousemove",
  "keydown",
  "scroll",
  "touchstart",
  "wheel",
] as const;

function readLastActivity(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || Date.now();
  } catch {
    return Date.now();
  }
}

function writeLastActivity(at: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(at));
  } catch {
    /* private mode — this tab still tracks its own */
  }
}

/**
 * Production only: sign out after `VITE_IDLE_LOGOUT_MINUTES` (default 15)
 * without a click, key, scroll or touch in any tab. Compares timestamps
 * rather than running one long timer, so a laptop waking from sleep is
 * signed out on its first check instead of carrying on.
 */
export function useIdleLogout() {
  const { logout } = useLogout();

  useEffect(() => {
    if (!import.meta.env.PROD || IDLE_MS <= 0) return;

    let lastWrite = 0;
    let loggingOut = false;
    const markActive = () => {
      const now = Date.now();
      if (now - lastWrite < WRITE_THROTTLE_MS) return;
      lastWrite = now;
      writeLastActivity(now);
    };
    const check = () => {
      if (loggingOut || Date.now() - readLastActivity() < IDLE_MS) return;
      loggingOut = true;
      void logout();
    };

    markActive();
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, markActive, { passive: true }),
    );
    // Coming back to the tab is a good moment to check.
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, CHECK_EVERY_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, markActive),
      );
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, [logout]);
}
