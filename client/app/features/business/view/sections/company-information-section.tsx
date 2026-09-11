import type { ICompanyInformation } from "@payback-billing/contracts";
import { useI18n } from "~/hooks";

/**
 * Reads `GET /company-information/user/:userId` (see
 * `getCompanyInformationForUser`, composed in via `ops/detail.ts`) — an independent
 * op, not a field bundled onto the business entity.
 */
export function CompanyInformationSection({
  companyInformation,
}: {
  companyInformation: ICompanyInformation | null | undefined;
}) {
  const { t } = useI18n();

  if (!companyInformation) {
    return (
      <section id="company" className="scroll-mt-20 space-y-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("businesses.detail.company")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("businesses.detail.noCompanyInfo")}
        </p>
      </section>
    );
  }

  const fields: Array<[string, string | null]> = [
    [t("businesses.fields.companyName"), companyInformation.companyName],
    [t("businesses.fields.ntnOrCnic"), companyInformation.ntn],
    [t("businesses.fields.address"), companyInformation.companyAddress],
    [t("businesses.fields.phone"), companyInformation.companyPhoneNumber],
    [t("businesses.fields.province"), companyInformation.companyProvince],
    [t("businesses.fields.country"), companyInformation.companyCountry],
    [t("businesses.fields.bankNotes"), companyInformation.bankNotes],
  ];

  return (
    <section id="company" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.company")}
      </h2>
      <div className="grid gap-2 rounded-xl border border-border/70 p-4 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <p key={label} className="text-sm">
            <span className="text-muted-foreground">{label}: </span>
            {value || t("common.status.dash")}
          </p>
        ))}
        <p className="text-sm">
          <span className="text-muted-foreground">
            {t("businesses.fields.isRegistered")}:{" "}
          </span>
          {companyInformation.isRegistered
            ? t("common.status.enabled")
            : t("common.status.disabled")}
        </p>
      </div>
    </section>
  );
}
