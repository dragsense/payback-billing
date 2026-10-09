import { useEffect } from "react";
import {
  PORTAL_BRAND_STYLE_ID,
  applyFavicon,
  settlePortalBrand,
  writePortalBrand,
} from "~/lib/portal-brand";
import { usePortalBootstrapQuery } from "../hooks/use-portal-bootstrap";
import { buildBrandPalette } from "../theme-palette";

const FONT_ID = "portal-branding-font";

/**
 * Applies the host business's theme app-wide — primary / secondary colours
 * (light + dark), font and favicon — from the public `portal-bootstrap`, and
 * remembers it so the next visit starts out branded.
 * Renders nothing; mount once inside the query provider.
 */
export function PortalBranding() {
  const { data, isSuccess, isError } = usePortalBootstrapQuery();
  const branding = data || null;

  useEffect(() => {
    if (typeof document === "undefined") return;
    // Until the server has answered, leave what the last visit left in place.
    if (isError) settlePortalBrand();
    if (!isSuccess) return;

    const palette = buildBrandPalette(branding ?? {});
    const font = branding?.fontFamily
      ? `--font-body: "${branding.fontFamily}", "Segoe UI", system-ui, sans-serif; --font-display: "${branding.fontFamily}", "Segoe UI", system-ui, sans-serif;`
      : "";
    // Each rule names the mode it is for and outranks `app.css`'s own `:root`
    // / `.dark` on specificity. Source order cannot be relied on: restored
    // from the last visit this sheet sits *before* the app's, where a plain
    // `.dark` loses to it; applied fresh it sits after, where a plain `:root`
    // would carry the light text colours into dark mode.
    const css = [
      font && `html:root { ${font} }`,
      palette.light && `html:root:not(.dark) { ${palette.light} }`,
      palette.dark && `html:root.dark { ${palette.dark} }`,
    ]
      .filter(Boolean)
      .join(" ");

    let style = document.getElementById(PORTAL_BRAND_STYLE_ID) as HTMLStyleElement | null;
    if (!css) {
      style?.remove();
    } else {
      if (!style) {
        style = document.createElement("style");
        style.id = PORTAL_BRAND_STYLE_ID;
        document.head.appendChild(style);
      }
      style.textContent = css;
    }

    let fontLink = document.getElementById(FONT_ID) as HTMLLinkElement | null;
    if (branding?.fontUrl) {
      if (!fontLink) {
        fontLink = document.createElement("link");
        fontLink.id = FONT_ID;
        fontLink.rel = "stylesheet";
        document.head.appendChild(fontLink);
      }
      fontLink.href = branding.fontUrl;
    } else {
      fontLink?.remove();
    }

    const faviconUrl = branding?.favicon?.url ?? null;
    if (faviconUrl) applyFavicon(faviconUrl);

    writePortalBrand(
      branding
        ? {
            title: branding.title ?? null,
            logoLightUrl: branding.logoLight?.url ?? null,
            logoDarkUrl: branding.logoDark?.url ?? null,
            faviconUrl,
            css,
          }
        : null,
    );
  }, [branding, isSuccess, isError]);

  return null;
}
