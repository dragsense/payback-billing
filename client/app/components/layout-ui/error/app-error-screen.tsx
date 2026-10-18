import { isRouteErrorResponse } from "react-router";
import {
  AlertTriangle,
  LogIn,
  RefreshCw,
  ShieldAlert,
  FileQuestion,
  Home,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { withAppBasename } from "~/lib/app-base";
import { ROOT_ROUTE } from "~/config/routes.config";
import { cn } from "~/lib/utils";
import { opT } from "~/locales";

export type AppErrorScreenProps = {
  error: unknown;
  className?: string;
};

type ResolvedError = {
  status?: number;
  title: string;
  message: string;
  hint: string;
  details?: string;
};

function resolveError(error: unknown): ResolvedError {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      return {
        status: 404,
        title: opT("errors.notFound.title"),
        message:
          typeof error.data === "string" && error.data
            ? error.data
            : opT("errors.notFound.message"),
        hint: opT("errors.notFound.hint"),
      };
    }
    if (error.status === 401 || error.status === 403) {
      const scope = error.status === 401 ? "unauthorized" : "forbidden";
      return {
        status: error.status,
        title: opT(`errors.${scope}.title`),
        message:
          typeof error.data === "string" && error.data
            ? error.data
            : opT(`errors.${scope}.message`),
        hint: opT(`errors.${scope}.hint`),
      };
    }
    return {
      status: error.status,
      title: opT("errors.httpError.title"),
      message:
        typeof error.data === "string" && error.data
          ? error.data
          : error.statusText || opT("errors.httpError.message"),
      hint: opT("errors.httpError.hint"),
    };
  }

  if (error instanceof Error) {
    return {
      title: opT("errors.unexpected.title"),
      message: error.message || opT("errors.unexpected.message"),
      hint: opT("errors.unexpected.hint"),
      details:
        import.meta.env.DEV && error.stack ? error.stack : undefined,
    };
  }

  return {
    title: opT("errors.unexpected.title"),
    message: opT("errors.unexpected.message"),
    hint: opT("errors.unexpected.hint"),
  };
}

function ErrorIcon({ status }: { status?: number }) {
  if (status === 404) return <FileQuestion className="size-7" />;
  if (status === 401 || status === 403) return <ShieldAlert className="size-7" />;
  return <AlertTriangle className="size-7" />;
}

/**
 * Centered full-viewport error UI for the root ErrorBoundary.
 * No i18n hooks — safe when providers are unmounted after a crash.
 */
export function AppErrorScreen({ error, className }: AppErrorScreenProps) {
  const resolved = resolveError(error);

  return (
    <div
      className={cn(
        "relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10",
        className,
      )}
      role="alert"
      aria-live="assertive"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--primary)_18%,transparent),transparent_55%),radial-gradient(ellipse_at_bottom_left,color-mix(in_oklch,var(--brand-accent)_14%,transparent),transparent_50%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(to_right,color-mix(in_oklch,var(--foreground)_6%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklch,var(--foreground)_6%,transparent)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_72%)]"
      />

      <div className="relative w-full max-w-lg rounded-2xl border bg-card/90 p-6 shadow-lg backdrop-blur-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
            <ErrorIcon status={resolved.status} />
          </div>

          {resolved.status ? (
            <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              HTTP {resolved.status}
            </p>
          ) : null}

          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {resolved.title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{resolved.message}</p>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground/90">
            {resolved.hint}
          </p>
        </div>

        {resolved.details ? (
          <details className="mt-5 rounded-lg border bg-muted/40 text-start">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground">
              {opT("errors.technicalDetails")}
            </summary>
            <pre className="max-h-48 overflow-auto border-t px-3 py-2 text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap">
              {resolved.details}
            </pre>
          </details>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Button variant="outline" asChild className="gap-2">
            <a href={withAppBasename(ROOT_ROUTE)}>
              {resolved.status === 404 ? (
                <Home className="size-4" />
              ) : (
                <LogIn className="size-4" />
              )}
              {resolved.status === 404
                ? opT("errors.notFound.goHome")
                : opT("auth.login.submit")}
            </a>
          </Button>
          <Button
            type="button"
            className="gap-2"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="size-4" />
            {opT("common.actions.retry")}
          </Button>
        </div>
      </div>
    </div>
  );
}
