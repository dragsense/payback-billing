import { Globe, Info } from "lucide-react";
import type { ICustomDomainDns } from "@payback-billing/contracts";
import { checkDomain } from "@payback-billing/contracts";
import { useApiQuery } from "~/hooks/use-api-query";
import { useI18n } from "~/hooks";
import { businessesService } from "../api";
import { businessKeys } from "../query-keys";

/**
 * Tells a business what to add at its DNS provider, but only once it has
 * actually typed a domain of its own.
 *
 * A bare label needs no DNS at all — the platform already answers on
 * `<label>.<platform domain>` — so showing records for it would be noise. The
 * records come from the server, because the target differs per deployment and
 * changes whenever the platform moves hosts.
 */
export function CustomDomainNotice({ value }: { value?: string | null }) {
  const { t } = useI18n();

  // Shape check only; the server re-validates against the real platform domain.
  const parsed = value ? checkDomain(value, "") : null;
  const isCustom = parsed?.ok === true && parsed.kind === "custom";

  const query = useApiQuery<ICustomDomainDns>(
    [...businessKeys.all, "custom-domain-dns"] as const,
    () => businessesService.getCustomDomainDns(),
    {},
    { staleTime: 5 * 60_000, enabled: isCustom },
  );

  if (!isCustom) return null;

  const dns = query.data;
  const records: { type: string; host: string; target: string }[] = [];
  if (dns?.cname) records.push({ type: "CNAME", host: value!, target: dns.cname });
  if (dns?.aRecord) records.push({ type: "A", host: value!, target: dns.aRecord });

  return (
    <div className="space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 sm:col-span-2">
      <p className="flex items-start gap-2 text-sm font-medium">
        <Globe className="mt-0.5 size-4 shrink-0" />
        {t("businesses.customDomain.title", { domain: value! })}
      </p>
      <p className="text-sm text-muted-foreground">
        {t("businesses.customDomain.description")}
      </p>

      {query.isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.customDomain.loading")}
        </p>
      ) : records.length > 0 ? (
        <div className="overflow-hidden rounded-md border border-border/70">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-1.5 text-left">
                  {t("businesses.customDomain.type")}
                </th>
                <th className="px-3 py-1.5 text-left">
                  {t("businesses.customDomain.host")}
                </th>
                <th className="px-3 py-1.5 text-left">
                  {t("businesses.customDomain.target")}
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.type} className="border-t border-border/70">
                  <td className="px-3 py-1.5 font-mono">{record.type}</td>
                  <td className="px-3 py-1.5 font-mono break-all">
                    {record.host}
                  </td>
                  <td className="px-3 py-1.5 font-mono break-all">
                    {record.target}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {dns?.nameservers?.length ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t("businesses.customDomain.nameservers")}
          </p>
          <ul className="space-y-0.5">
            {dns.nameservers.map((ns) => (
              <li key={ns} className="font-mono text-sm break-all">
                {ns}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* No records configured for this deployment — say so rather than imply
          the domain will just work. */}
      {!query.isPending && records.length === 0 && !dns?.nameservers?.length ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.customDomain.notConfigured")}
        </p>
      ) : null}

      {/* Copy, not configuration — so it is translated here rather than sent
          down from the server. */}
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        {t("businesses.customDomain.propagation")}
      </p>
    </div>
  );
}
