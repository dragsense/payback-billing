import type { ICompanyInformation } from "@payback-billing/contracts";
import { DetailBoolean, DetailField } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";

/**
 * Reads `GET /company-information/user/:userId/profiles` (see
 * `getCompanyProfilesForUser`, composed in via `ops/detail.ts`) — an independent op,
 * not a field bundled onto the client entity.
 *
 * A client holds one profile per company registration: the default, plus one
 * per integration its business has enabled. The detail page shows the default
 * in the sidebar (`compact`) and the FBR / PRA profiles in the main column,
 * because an FBR and a PRA registration can carry different NTNs.
 */
export function CompanyInformationSection({
  profiles,
  onEdit,
  title,
  emptyText,
  compact = false,
  id = "company",
}: {
  profiles: ICompanyInformation[];
  onEdit?: () => void;
  title: string;
  emptyText: string;
  /** Single column, for narrow hosts such as the detail sidebar. */
  compact?: boolean;
  /** Anchor id — detail navs scroll to it. */
  id?: string;
}) {
  const { t } = useI18n();

  const header = (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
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
      <section id={id} className="scroll-mt-20 space-y-2">
        {header}
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </section>
    );
  }

  return (
    <section id={id} className="scroll-mt-20 space-y-2">
      {header}
      <div className={compact ? "space-y-3" : "grid gap-3 xl:grid-cols-2"}>
        {profiles.map((profile) => {
          const fields: Array<[string, string | null | undefined]> = [
            [t("clients.fields.companyName"), profile.companyName],
            [t("clients.fields.ntn"), profile.ntn],
            [t("clients.fields.strn"), profile.strn],
            [t("clients.fields.phone"), profile.companyPhoneNumber],
            [t("clients.fields.province"), profile.companyProvince],
            [t("clients.fields.country"), profile.companyCountry],
            [t("clients.fields.address"), profile.companyAddress],
          ];

          return (
            <div
              key={profile.id}
              className="space-y-3 rounded-xl border border-border/70 bg-background p-4"
            >
              {profile.integrationType ? (
                <Badge integration={profile.integrationType} />
              ) : null}
              <div className={compact ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
                {fields.map(([label, value]) => (
                  <DetailField key={label} label={label} value={value} />
                ))}
                <DetailField
                  label={t("clients.fields.isRegistered")}
                  value={
                    <DetailBoolean
                      value={Boolean(profile.isRegistered)}
                      trueLabel={t("common.status.enabled")}
                      falseLabel={t("common.status.disabled")}
                    />
                  }
                />
                <DetailField
                  label={t("clients.fields.bankNotes")}
                  value={profile.bankNotes}
                  valueClassName="whitespace-pre-line"
                  className={compact ? undefined : "sm:col-span-2"}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Badge({ integration }: { integration: string }) {
  return (
    <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold tracking-wide text-primary uppercase">
      {integration}
    </span>
  );
}
