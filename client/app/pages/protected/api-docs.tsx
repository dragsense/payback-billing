import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { getAppConfig } from "~/config";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui";

export function meta() {
  return [{ title: "API docs" }];
}

/** Server default for `AUTH_API_KEY_PREFIX`. */
const KEY_PREFIX = "tk_";

type Endpoint = [method: string, path: string, summary: string];

/**
 * The business-facing endpoints we document for API keys — a curated list,
 * deliberately not the internal Swagger reference. Only controllers marked
 * `@AllowApiKey()` on the server (clients, billings) accept keys.
 */
const ENDPOINT_GROUPS: { title: string; endpoints: Endpoint[] }[] = [
  {
    title: "Clients",
    endpoints: [
      ["GET", "/clients", "List clients"],
      ["GET", "/clients/stats", "Client totals"],
      ["GET", "/clients/:id", "Get one client"],
      ["GET", "/clients/:id/company", "A client's company"],
      ["POST", "/clients", "Create a client"],
      ["PATCH", "/clients/:id", "Update a client"],
      ["PATCH", "/clients/:id/activate", "Activate a client"],
      ["PATCH", "/clients/:id/deactivate", "Deactivate a client"],
      ["DELETE", "/clients/:id", "Delete a client"],
      ["PATCH", "/clients/:id/restore", "Restore a deleted client"],
    ],
  },
  {
    title: "Billings (invoices)",
    endpoints: [
      ["GET", "/billings", "List invoices"],
      ["GET", "/billings/stats", "Invoice totals"],
      ["GET", "/billings/preview-invoice-number", "Next invoice number"],
      ["GET", "/billings/payment-terms", "Payment terms"],
      ["GET", "/billings/outstanding", "Unpaid invoices"],
      ["GET", "/billings/outstanding/page", "Unpaid invoices, paginated"],
      ["GET", "/billings/user/:userId/outstanding", "A client's unpaid invoices"],
      ["GET", "/billings/:id", "Get one invoice"],
      ["GET", "/billings/:id/history", "Invoice history"],
      ["GET", "/billings/:id/invoice", "Download the invoice document"],
      ["GET", "/billings/:id/returnable", "Quantities that can still be returned"],
      ["POST", "/billings", "Create an invoice"],
      ["PATCH", "/billings/:id", "Update an invoice"],
      ["PATCH", "/billings/:id/line-items", "Update line items"],
      ["PATCH", "/billings/:id/notes", "Update notes"],
      ["PATCH", "/billings/:id/apply-credit", "Apply client credit"],
      ["PATCH", "/billings/:id/cancel", "Cancel an invoice"],
      ["PATCH", "/billings/:id/refund", "Refund an invoice"],
      ["POST", "/billings/:id/duplicate", "Duplicate an invoice"],
      ["POST", "/billings/:id/send-email", "Email the invoice to the client"],
      ["DELETE", "/billings/:id", "Delete an invoice"],
      ["PATCH", "/billings/:id/restore", "Restore a deleted invoice"],
    ],
  },
];

function absoluteApiUrl(): string {
  const { apiUrl } = getAppConfig();
  if (/^https?:\/\//.test(apiUrl) || typeof window === "undefined") return apiUrl;
  return `${window.location.origin}${apiUrl}`;
}

function CodeBlock({ code }: { code: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked — the text is still selectable.
    }
  };

  return (
    <div className="relative" dir="ltr">
      <pre className="bg-muted overflow-x-auto rounded-md p-3 pr-20 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="absolute top-1.5 right-1.5"
        onClick={copy}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? t("apiDocs.copied") : t("apiDocs.copy")}
      </Button>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      {children ? <CardContent className="space-y-3 text-sm">{children}</CardContent> : null}
    </Card>
  );
}

export default function ApiDocsRoute() {
  const { t } = useI18n();
  const baseUrl = absoluteApiUrl();
  const sampleKey = `${KEY_PREFIX}xxxxxxxxxxxxxxxx`;

  const headerSample = `X-Api-Key: ${sampleKey}\n\n# or\nAuthorization: Bearer ${sampleKey}`;
  const curlSample = `curl "${baseUrl}/clients?page=1&limit=10" \\\n  -H "X-Api-Key: ${sampleKey}"`;
  const fetchSample = `const res = await fetch("${baseUrl}/clients?page=1&limit=10", {\n  headers: { "X-Api-Key": process.env.PAYBACK_API_KEY },\n});\nif (res.status === 401) throw new Error("Key invalid, expired or revoked");\nconst data = await res.json();`;

  return (
    <Page title={t("apiDocs.title")} description={t("apiDocs.description")}>
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <Section title={t("apiDocs.overviewTitle")} description={t("apiDocs.overviewBody")} />

        <Section title={t("apiDocs.getKeyTitle")} description={t("apiDocs.getKeyBody")}>
          <p className="text-muted-foreground">
            {t("apiDocs.getKeyOnce", { prefix: KEY_PREFIX })}
          </p>
        </Section>

        <Section title={t("apiDocs.authTitle")} description={t("apiDocs.authBody")}>
          <div className="space-y-1">
            <p className="font-medium">{t("apiDocs.baseUrl")}</p>
            <CodeBlock code={baseUrl} />
          </div>
          <CodeBlock code={headerSample} />
        </Section>

        <Section title={t("apiDocs.exampleTitle")} description={t("apiDocs.exampleBody")}>
          <CodeBlock code={curlSample} />
          <CodeBlock code={fetchSample} />
        </Section>

        <Section title={t("apiDocs.limitsTitle")}>
          <ul className="text-muted-foreground list-disc space-y-1 ps-5">
            <li>{t("apiDocs.limitKeys")}</li>
            <li>{t("apiDocs.limitInvalid")}</li>
          </ul>
        </Section>

        <Section title={t("apiDocs.securityTitle")}>
          <ul className="text-muted-foreground list-disc space-y-1 ps-5">
            <li>{t("apiDocs.securityServer")}</li>
            <li>{t("apiDocs.securityOne")}</li>
            <li>{t("apiDocs.securityLeak")}</li>
          </ul>
        </Section>

        <Section title={t("apiDocs.referenceTitle")} description={t("apiDocs.referenceBody")}>
          <div className="space-y-4" dir="ltr">
            {ENDPOINT_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1.5">
                <p className="font-medium">{group.title}</p>
                <div className="divide-y rounded-md border">
                  {group.endpoints.map(([method, path, summary]) => (
                    <div
                      key={`${method} ${path}`}
                      className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2"
                    >
                      <span className="w-14 font-mono text-xs font-semibold">{method}</span>
                      <code className="font-mono text-xs break-all">{path}</code>
                      <span className="text-muted-foreground basis-full text-xs sm:ms-auto sm:basis-auto">
                        {summary}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </Page>
  );
}
