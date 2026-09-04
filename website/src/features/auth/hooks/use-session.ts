import { useEffect, useState } from "react";
import { getSiteConfig } from "@/config";
import { fetchAppSession } from "../api";

export type AppSessionState = {
  signedIn: boolean | null;
  isLoading: boolean;
};

/** Detects the app cookie session via `GET /auth/me`. */
export function useSession(): AppSessionState {
  const apiUrl = getSiteConfig().apiUrl;
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAppSession(apiUrl).then((ok) => {
      if (!cancelled) setSignedIn(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [apiUrl]);

  return {
    signedIn,
    isLoading: signedIn === null,
  };
}
