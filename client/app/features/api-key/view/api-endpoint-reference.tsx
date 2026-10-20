import { useState } from "react";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { API_ENDPOINT_GROUPS, type ApiEndpoint } from "../endpoints";
import { CodeBlock } from "./code-block";

/** Scalar's method colours. */
const METHOD_CLASS: Record<ApiEndpoint["method"], string> = {
  GET: "text-sky-600 dark:text-sky-400",
  POST: "text-emerald-600 dark:text-emerald-400",
  PATCH: "text-amber-600 dark:text-amber-400",
  DELETE: "text-rose-600 dark:text-rose-400",
};

function MethodTag({ method, className }: { method: ApiEndpoint["method"]; className?: string }) {
  return (
    <span className={cn("font-mono text-[11px] font-semibold uppercase", METHOD_CLASS[method], className)}>
      {method}
    </span>
  );
}

const keyOf = (endpoint: ApiEndpoint) => `${endpoint.method} ${endpoint.path}`;

/**
 * Every endpoint an API key reaches, laid out like Scalar: the endpoint list
 * on the side, the picked one's query, body and response beside it.
 */
export function ApiEndpointReference() {
  const { t } = useI18n();
  const [selected, setSelected] = useState(() => keyOf(API_ENDPOINT_GROUPS[0].endpoints[0]));
  const endpoint =
    API_ENDPOINT_GROUPS.flatMap((group) => group.endpoints).find(
      (item) => keyOf(item) === selected,
    ) ?? API_ENDPOINT_GROUPS[0].endpoints[0];

  const samples = [
    endpoint.query ? { label: t("apiDocs.query"), code: endpoint.query } : null,
    endpoint.body ? { label: t("apiDocs.body"), code: endpoint.body } : null,
    endpoint.response ? { label: t("apiDocs.response"), code: endpoint.response } : null,
  ].filter((sample) => sample !== null);

  return (
    <div className="grid overflow-hidden rounded-lg border md:grid-cols-[17rem_1fr]" dir="ltr">
      <nav className="bg-muted/40 max-h-72 overflow-y-auto border-b p-2 md:max-h-[70vh] md:border-e md:border-b-0">
        {API_ENDPOINT_GROUPS.map((group) => (
          <div key={group.title} className="mb-3 last:mb-0">
            <p className="text-muted-foreground px-2 py-1 text-[11px] font-semibold tracking-wide uppercase">
              {group.title}
            </p>
            {group.endpoints.map((item) => {
              const key = keyOf(item);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(key)}
                  className={cn(
                    "flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-start text-xs",
                    key === selected ? "bg-background shadow-sm" : "hover:bg-background/60",
                  )}
                >
                  <MethodTag method={item.method} className="w-12 shrink-0" />
                  <span className="truncate">{item.summary}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="min-w-0 space-y-4 p-4 md:max-h-[70vh] md:overflow-y-auto">
        <div className="space-y-1">
          <h3 className="text-base font-semibold">{endpoint.summary}</h3>
          <div className="bg-muted flex items-baseline gap-2 rounded-md px-3 py-2">
            <MethodTag method={endpoint.method} />
            <code className="font-mono text-xs break-all">{endpoint.path}</code>
          </div>
          {endpoint.note ? (
            <p className="text-muted-foreground text-xs">{endpoint.note}</p>
          ) : null}
        </div>
        {samples.map((sample) => (
          <div key={sample.label} className="space-y-1">
            <p className="text-muted-foreground text-xs font-medium">{sample.label}</p>
            <CodeBlock code={sample.code} />
          </div>
        ))}
      </div>
    </div>
  );
}
