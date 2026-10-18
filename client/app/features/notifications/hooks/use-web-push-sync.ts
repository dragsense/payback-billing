import { useEffect } from "react";
import { enableWebPush } from "../lib/web-push";

/**
 * Keeps this browser subscribed while the user has push on. Never prompts —
 * permission is asked from the settings form, on a click.
 */
export function useWebPushSync(enabled: boolean | undefined) {
  useEffect(() => {
    if (!enabled) return;
    void enableWebPush({ prompt: false }).catch(() => undefined);
  }, [enabled]);
}
