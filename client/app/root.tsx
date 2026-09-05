import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { Route } from "./+types/root";
import { AppErrorScreen, AppLoader } from "~/components/layout-ui";
import { TooltipProvider } from "~/components/ui/tooltip";
import { SettingsPrefsSync, settingsOps } from "~/features/settings";
import {
  ThemeProvider,
  THEME_STORAGE_KEY,
  I18nProvider,
} from "~/hooks";
import { queryClient } from "~/lib/query";
import { LANGUAGE_STORAGE_KEY } from "~/locales";
import { OpsProvider } from "~/ops";
import "./app.css";

const themeInitScript = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var t=localStorage.getItem(k)||'system';var r=t==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;document.documentElement.classList.remove('light','dark');document.documentElement.classList.add(r);}catch(e){}})();`;

const localeInitScript = `(function(){try{var k=${JSON.stringify(LANGUAGE_STORAGE_KEY)};var lang=localStorage.getItem(k)||'en';if(lang==='ar'){lang='ur';localStorage.setItem(k,'ur');}var dir=lang==='ur'?'rtl':'ltr';document.documentElement.lang=lang;document.documentElement.dir=dir;document.documentElement.setAttribute('dir',dir);}catch(e){}})();`;

const appAsset = (file: string) => {
  const base = import.meta.env.BASE_URL.endsWith("/")
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return `${base}${file}`;
};

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&display=swap",
  },
  { rel: "icon", href: appAsset("favicon.ico"), sizes: "any" },
  {
    rel: "icon",
    href: appAsset("favicon-32x32.png"),
    type: "image/png",
    sizes: "32x32",
  },
  {
    rel: "icon",
    href: appAsset("favicon-16x16.png"),
    type: "image/png",
    sizes: "16x16",
  },
  { rel: "apple-touch-icon", href: appAsset("apple-touch-icon.png") },
  { rel: "manifest", href: appAsset("site.webmanifest") },
];

export function HydrateFallback() {
  return <AppLoader />;
}

/** Document shell only — keep React providers in `App`. */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#1800a0" />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: localeInitScript }} />
      </head>
      <body suppressHydrationWarning>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <TooltipProvider delayDuration={0}>
          <QueryClientProvider client={queryClient}>
            <OpsProvider store={settingsOps}>
              {() => (
                <>
                  <SettingsPrefsSync />
                  <Outlet />
                </>
              )}
            </OpsProvider>
          </QueryClientProvider>
        </TooltipProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <AppErrorScreen error={error} />;
}
