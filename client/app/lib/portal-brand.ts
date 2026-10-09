/**
 * The host business's brand, remembered in this browser.
 *
 * The theme itself comes from the server (`/business-themes/portal`), but the
 * loader and the login screen are on screen before that answer arrives. What
 * was applied last time is kept here so the very first paint is already the
 * business's own. `localStorage` is per origin, so each portal host keeps its
 * own copy and the main domain never sees one.
 */
import { useSyncExternalStore } from "react";

export const PORTAL_BRAND_STORAGE_KEY = "app.portal-brand";
export const PORTAL_BRAND_STYLE_ID = "portal-branding";

export type PortalBrand = {
  title: string | null;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  /** The colour / font variables, ready to drop into a `<style>`. */
  css: string;
};

export type PortalBrandState = {
  /**
   * False until it is known whether this host has a brand at all — nothing
   * remembered and the server not heard from yet. Whoever draws a logo shows a
   * placeholder meanwhile, rather than the app's own mark and then a swap.
   */
  resolved: boolean;
  /** Null once resolved means "no brand here" — use the app's own. */
  brand: PortalBrand | null;
};

const UNRESOLVED: PortalBrandState = { resolved: false, brand: null };

/** `undefined` until first read — the storage is only touched in the browser. */
let state: PortalBrandState | undefined;
const listeners = new Set<() => void>();

export function readPortalBrand(): PortalBrandState {
  if (state) return state;
  try {
    const raw = localStorage.getItem(PORTAL_BRAND_STORAGE_KEY);
    if (raw === null) {
      state = UNRESOLVED;
    } else {
      // A stored `null` is an answer too: this host has no brand.
      const parsed: unknown = JSON.parse(raw);
      state = {
        resolved: true,
        brand:
          parsed && typeof parsed === "object" ? (parsed as PortalBrand) : null,
      };
    }
  } catch {
    state = UNRESOLVED;
  }
  return state;
}

function publish(next: PortalBrandState): void {
  state = next;
  for (const listener of listeners) listener();
}

/** Remember the server's answer — a brand, or `null` for none — and show it. */
export function writePortalBrand(brand: PortalBrand | null): void {
  const previous = readPortalBrand();
  if (
    previous.resolved &&
    JSON.stringify(previous.brand) === JSON.stringify(brand)
  ) {
    return;
  }
  try {
    localStorage.setItem(PORTAL_BRAND_STORAGE_KEY, JSON.stringify(brand));
  } catch {
    // Private mode / blocked storage — the brand still applies for this visit.
  }
  publish({ resolved: true, brand });
}

/**
 * The server could not be asked. Stop waiting and fall back to the app's own
 * look for this visit, without remembering that as the answer.
 */
export function settlePortalBrand(): void {
  if (!readPortalBrand().resolved) publish({ resolved: true, brand: null });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The remembered brand and whether it is known yet. Unresolved on the
 * prerender and the hydrating render, so the markup matches before it settles.
 */
export function usePortalBrand(): PortalBrandState {
  return useSyncExternalStore(subscribe, readPortalBrand, () => UNRESOLVED);
}

/** Set every favicon link — the browser picks among them by size. */
export function applyFavicon(url: string): void {
  const icons = document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']");
  if (icons.length === 0) {
    document.head.appendChild(
      Object.assign(document.createElement("link"), { rel: "icon", href: url }),
    );
    return;
  }
  for (const icon of icons) {
    icon.removeAttribute("sizes");
    icon.removeAttribute("type");
    icon.href = url;
  }
}

/**
 * Inline in `<head>`: puts the remembered colours and favicon in place before
 * anything paints, the same way the light/dark class is set.
 */
export const portalBrandInitScript = `(function(){try{var b=JSON.parse(localStorage.getItem(${JSON.stringify(PORTAL_BRAND_STORAGE_KEY)})||'null');if(!b)return;var d=document;if(b.css){var s=d.createElement('style');s.id=${JSON.stringify(PORTAL_BRAND_STYLE_ID)};s.textContent=b.css;d.head.appendChild(s);}if(b.faviconUrl){var l=d.querySelectorAll("link[rel~='icon']");for(var i=0;i<l.length;i++){l[i].removeAttribute('sizes');l[i].removeAttribute('type');l[i].href=b.faviconUrl;}}}catch(e){}})();`;
