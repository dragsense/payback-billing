import { getSiteConfig } from "@/config";

/** Website → API. Cookie session via `GET /auth/me`. */
export async function fetchAppSession(
  apiUrl = getSiteConfig().apiUrl,
): Promise<boolean> {
  const base = apiUrl.replace(/\/$/, "");
  try {
    const meRes = await fetch(`${base}/auth/me`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    return meRes.ok;
  } catch {
    return false;
  }
}
