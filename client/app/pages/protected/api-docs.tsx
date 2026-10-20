import { ApiEndpointReference, CodeBlock } from "~/features/api-key";
import { getAppConfig } from "~/config";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import {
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

/**
 * The API on the platform's own domain — never the business subdomain the
 * page is open on, since a key works the same from any host.
 */
function absoluteApiUrl(): string {
  const { apiUrl, platformDomain } = getAppConfig();
  if (/^https?:\/\//.test(apiUrl) || typeof window === "undefined") return apiUrl;
  const { protocol, port } = window.location;
  return `${protocol}//${platformDomain}${port ? `:${port}` : ""}${apiUrl}`;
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

  const curlSample = `curl "${baseUrl}/clients?page=1&limit=10" \\n  -H "X-Api-Key: ${sampleKey}"\n\n# or: -H "Authorization: Bearer ${sampleKey}"`;

  return (
    <Page title={t("apiDocs.title")} description={t("apiDocs.description")}>
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <Section title={t("apiDocs.overviewTitle")} description={t("apiDocs.overviewBody")}>
          <div className="space-y-1">
            <p className="font-medium">{t("apiDocs.baseUrl")}</p>
            <CodeBlock code={baseUrl} />
          </div>
          <p className="text-muted-foreground">{t("apiDocs.authBody")}</p>
          <CodeBlock code={curlSample} />
          <ul className="text-muted-foreground list-disc space-y-1 ps-5 text-xs">
            <li>{t("apiDocs.limitKeys")}</li>
            <li>{t("apiDocs.limitInvalid")}</li>
            <li>{t("apiDocs.securityServer")}</li>
            <li>{t("apiDocs.securityLeak")}</li>
          </ul>
        </Section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">{t("apiDocs.referenceTitle")}</h2>
            <p className="text-muted-foreground text-sm">{t("apiDocs.referenceBody")}</p>
          </div>
          <ApiEndpointReference />
        </section>
      </div>
    </Page>
  );
}
