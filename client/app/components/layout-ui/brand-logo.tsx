import { useState } from "react";
import { getAppConfig } from "~/config";
import { usePortalBrand } from "~/lib/portal-brand";
import { cn } from "~/lib/utils";

export type BrandLogoProps = {
  width: number;
  height: number;
  className?: string;
};

/**
 * A logo-shaped skeleton for while the brand is still being resolved: a soft
 * tile with a light sweeping across it, so the space reads as "a logo is
 * coming" rather than as an empty box. Pure SVG — the sweep is animated in the
 * markup itself, so it runs before any stylesheet or provider is ready.
 */
function LogoSkeleton({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 40"
      className={cn(className, "aspect-square text-primary")}
    >
      <defs>
        <linearGradient id="brand-logo-sweep" x1="-1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.1" />
          <stop offset="0.5" stopColor="currentColor" stopOpacity="0.32" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.1" />
          <animate
            attributeName="x1"
            values="-1;1"
            dur="1.4s"
            repeatCount="indefinite"
          />
          <animate
            attributeName="x2"
            values="0;2"
            dur="1.4s"
            repeatCount="indefinite"
          />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#brand-logo-sweep)" />
      {/* The suggestion of a mark inside the tile. */}
      <circle cx="15" cy="16" r="5" fill="currentColor" fillOpacity="0.22" />
      <rect
        x="9"
        y="25"
        width="22"
        height="4"
        rx="2"
        fill="currentColor"
        fillOpacity="0.22"
      />
    </svg>
  );
}

/**
 * The stand-in when there is no logo at all — a business that has uploaded
 * none, or an image that will not load: the brand's initial on a tile in the
 * theme's primary colour, so the portal still has a mark of its own.
 */
function LogoMonogram({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "•";
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 40"
      className={cn(className, "aspect-square text-primary")}
    >
      <rect width="40" height="40" rx="10" fill="currentColor" />
      <text
        x="20"
        y="21"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="20"
        fontWeight="700"
        className="fill-primary-foreground font-heading"
      >
        {initial}
      </text>
    </svg>
  );
}

/**
 * The mark shown outside the sidebar — loader, login. On a business portal it
 * is that business's logo (light / dark); the app's own only once it is known
 * the host has none. Until then a logo skeleton holds the space, so the app's
 * mark never shows first and then swaps; with no logo at all, or one that will
 * not load, the brand's initial stands in.
 * No context hooks: safe before the providers mount.
 */
export function BrandLogo({ width, height, className }: BrandLogoProps) {
  const app = getAppConfig();
  const { resolved, brand } = usePortalBrand();
  // URLs that failed to load, so a broken image is replaced, not left broken.
  const [failed, setFailed] = useState<string[]>([]);

  if (!resolved) {
    return <LogoSkeleton className={className} />;
  }

  const brandLogo = brand?.logoLightUrl ?? brand?.logoDarkUrl;
  const light = brand ? brandLogo : app.logoMark;
  const dark = brand?.logoDarkUrl;

  if (!light || failed.includes(light)) {
    return (
      <LogoMonogram name={brand?.title ?? app.name} className={className} />
    );
  }

  const showDark = Boolean(dark && dark !== light && !failed.includes(dark));
  const onError = (url: string) => () =>
    setFailed((urls) => (urls.includes(url) ? urls : [...urls, url]));

  return (
    <>
      <img
        src={light}
        alt=""
        width={width}
        height={height}
        decoding="async"
        onError={onError(light)}
        className={cn(className, showDark && "dark:hidden")}
      />
      {showDark && dark ? (
        <img
          src={dark}
          alt=""
          width={width}
          height={height}
          decoding="async"
          onError={onError(dark)}
          className={cn(className, "hidden dark:block")}
        />
      ) : null}
    </>
  );
}

/**
 * The name beside it — the business's title on its portal, else the app's.
 * Null while it is not yet known which.
 */
export function useBrandName(): string | null {
  const { resolved, brand } = usePortalBrand();
  if (!resolved) return null;
  return brand?.title ?? getAppConfig().name;
}
