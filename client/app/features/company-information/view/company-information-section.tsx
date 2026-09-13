import type { ICompanyInformation } from "@payback-billing/contracts";
import { useEffect } from "react";
import { DetailBoolean, DetailField } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/**
 * Reads `GET /company-information/user/:userId` (see
 * `getCompanyInformationForUser`, composed in via `ops/detail.ts`) — an independent
 * op, not a field bundled onto the business entity.
 */
export function CompanyInformationSection({
  store,
  userId,
  title,
  emptyText,
  compact = false,
}: {
  store: OpsStore;
  userId?: string | null;
  title: string;
  /** Host-provided copy — the same panel serves business and client pages. */
  emptyText: string;
  /** Single column, for narrow hosts such as a detail sidebar. */
  compact?: boolean;
}) {
  const { t } = useI18n();
  const infoOp = useOp(store, "getCompanyInformationForUser");

  useEffect(() => {
    if (userId && infoOp.kind === "query") infoOp.setParams({ userId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const companyInformation =
    infoOp.kind === "query"
      ? (infoOp.data as ICompanyInformation | null | undefined)
      : undefined;

  const heading = (
    <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
      {title}
    </h2>
  );

  if (!companyInformation) {
    return (
      <section id="company" className="scroll-mt-20 space-y-2">
        {heading}
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </section>
    );
  }

  const fields: Array<[string, string | null | undefined]> = [
    [t("companyInformation.fields.companyName"), companyInformation.companyName],
    [t("companyInformation.fields.ntnOrCnic"), companyInformation.ntn],
    [t("businesses.fields.strn"), companyInformation.strn],
    [t("companyInformation.fields.phone"), companyInformation.companyPhoneNumber],
    [t("companyInformation.fields.province"), companyInformation.companyProvince],
    [t("companyInformation.fields.country"), companyInformation.companyCountry],
    [t("companyInformation.fields.address"), companyInformation.companyAddress],
  ];

  return (
    <section id="company" className="scroll-mt-20 space-y-2">
      {heading}
      <div
        className={
          compact
            ? "grid gap-3 rounded-xl border border-border/70 bg-background p-4"
            : "grid gap-3 rounded-xl border border-border/70 p-4 sm:grid-cols-2"
        }
      >
        {fields.map(([label, value]) => (
          <DetailField key={label} label={label} value={value} />
        ))}
        <DetailField
          label={t("companyInformation.fields.isRegistered")}
          value={
            <DetailBoolean
              value={Boolean(companyInformation.isRegistered)}
              trueLabel={t("common.status.enabled")}
              falseLabel={t("common.status.disabled")}
            />
          }
        />
        <DetailField
          label={t("companyInformation.fields.bankNotes")}
          value={companyInformation.bankNotes}
          valueClassName="whitespace-pre-line"
          className={compact ? undefined : "sm:col-span-2"}
        />
      </div>
    </section>
  );
}
