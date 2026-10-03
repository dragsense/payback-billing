import { useEffect } from "react";
import { usePortalBootstrap } from "../hooks/use-portal-bootstrap";

const STYLE_ID = "portal-branding";
const FONT_ID = "portal-branding-font";

/**
 * Applies the host business's theme app-wide — primary / secondary colours
 * (light + dark), font and favicon — from the public `portal-bootstrap`.
 * Renders nothing; mount once inside the query provider.
 */
export function PortalBranding() {
  const branding = usePortalBootstrap();

  useEffect(() => {
    if (typeof document === "undefined") return;
    const vars = (primary?: string | null, secondary?: string | null) =>
      [
        primary && `--primary: ${primary}; --sidebar-primary: ${primary}; --ring: ${primary};`,
        secondary && `--secondary: ${secondary};`,
      ]
        .filter(Boolean)
        .join(" ");
    const font = branding?.fontFamily
      ? `--font-body: "${branding.fontFamily}", "Segoe UI", system-ui, sans-serif; --font-display: "${branding.fontFamily}", "Segoe UI", system-ui, sans-serif;`
      : "";
    const light = `${vars(branding?.primaryColorLight, branding?.secondaryColorLight)} ${font}`.trim();
    const dark = vars(branding?.primaryColorDark, branding?.secondaryColorDark);

    let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!light && !dark) {
      style?.remove();
    } else {
      if (!style) {
        style = document.createElement("style");
        style.id = STYLE_ID;
        document.head.appendChild(style);
      }
      style.textContent = `${light ? `:root { ${light} }` : ""}${dark ? ` .dark { ${dark} }` : ""}`;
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

    const faviconUrl = branding?.favicon?.url;
    if (faviconUrl) {
      const icon =
        (document.querySelector("link[rel~='icon']") as HTMLLinkElement | null) ??
        Object.assign(document.createElement("link"), { rel: "icon" });
      icon.href = faviconUrl;
      if (!icon.parentNode) document.head.appendChild(icon);
    }
  }, [branding]);

  return null;
}
