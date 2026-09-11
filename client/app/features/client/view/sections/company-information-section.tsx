import type { ICompanyInformation } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";

/**
 * Reads `GET /company-information/user/:userId/profiles` (see
 * `getCompanyProfilesForUser`, composed in via `ops/detail.ts`) — an independent op,
 * not a field bundled onto the client entity.
 *
 * A client holds one profile per company registration: the default, plus one
 * per integration its business has enabled. They are listed side by side
 * because an FBR and a PRA registration can carry different NTNs.
 */
export function CompanyInformationSection({
  profiles,
  onEdit,
}: {
  profiles: ICompanyInformation[];
  onEdit?: () => void;
}) {
  const { t } = useI18n();

  const header = (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("clients.detail.company")}
      </h2>
      {onEdit ? (
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          {t("common.actions.edit")}
        </Button>
      ) : null}
    </div>
  );

  if (profiles.length === 0) {
    return (
      <section id="company" className="scroll-mt-20 space-y-2">
        {header}
        <p className="text-sm text-muted-foreground">
          {t("clients.detail.noCompanyInfo")}
        </p>
      </section>
    );
  }

  return (
    <section id="company" className="scroll-mt-20 space-y-2">
      {header}
      <div className="space-y-3">
        {profiles.map((profile) => {
          const fields: Array<[string, string | null]> = [
            [t("clients.fields.companyName"), profile.companyName],
            [t("clients.fields.ntn"), profile.ntn],
            [t("clients.fields.address"), profile.companyAddress],
            [t("clients.fields.phone"), profile.companyPhoneNumber],
            [t("clients.fields.province"), profile.companyProvince],
            [t("clients.fields.country"), profile.companyCountry],
            [t("clients.fields.bankNotes"), profile.bankNotes],
          ];

          return (
            <div
              key={profile.id}
              className="space-y-2 rounded-xl border border-border/70 p-4"
            >
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {profile.integrationType ?? t("clients.company.defaultTab")}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.map(([label, value]) => (
                  <p key={label} className="text-sm">
                    <span className="text-muted-foreground">{label}: </span>
                    {value || t("common.status.dash")}
                  </p>
                ))}
                <p className="text-sm">
                  <span className="text-muted-foreground">
                    {t("clients.fields.isRegistered")}:{" "}
                  </span>
                  {profile.isRegistered
                    ? t("common.status.enabled")
                    : t("common.status.disabled")}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
