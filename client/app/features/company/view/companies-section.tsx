import { Pencil } from "lucide-react";
import type { ICompany } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { DetailBoolean, DetailField } from "~/components/layout-ui";
import { useI18n } from "~/hooks";

/**
 * Several companies as one detail-page panel — a client may hold more than one
 * registration, each with its own NTN.
 *
 * Presentational: the host page owns the query and the edit op, and passes
 * `onEdit` only where editing is allowed.
 */
export function CompaniesSection({
  id = "company",
  companies,
  title,
  emptyText,
  onEdit,
  compact = false,
}: {
  id?: string;
  companies: ICompany[];
  title: string;
  emptyText: string;
  onEdit?: (company: ICompany) => void;
  compact?: boolean;
}) {
  const { t } = useI18n();

  const heading = (
    <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
      {title}
    </h2>
  );

  if (companies.length === 0) {
    return (
      <section id={id} className="scroll-mt-20 space-y-2">
        {heading}
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </section>
    );
  }

  return (
    <section id={id} className="scroll-mt-20 space-y-2">
      {heading}
      {companies.map((company) => (
        <div
          key={company.id}
          className="relative grid gap-3 rounded-xl border border-border/70 bg-background p-4"
        >
          {onEdit ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 size-7"
              aria-label={t("common.actions.edit")}
              onClick={() => onEdit(company)}
            >
              <Pencil className="size-3.5" />
            </Button>
          ) : null}
          <div className={compact ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
            {(
              [
                [t("companyInformation.fields.companyName"), company.companyName],
                [t("companyInformation.fields.ntnOrCnic"), company.ntn],
                [t("businesses.fields.strn"), company.strn],
                [t("companyInformation.fields.phone"), company.companyPhoneNumber],
                [t("companyInformation.fields.province"), company.companyProvince],
                [t("companyInformation.fields.country"), company.companyCountry],
                [t("companyInformation.fields.address"), company.companyAddress],
              ] as Array<[string, string | null | undefined]>
            ).map(([label, value]) => (
              <DetailField key={label} label={label} value={value} />
            ))}
            <DetailField
              label={t("companyInformation.fields.isRegistered")}
              value={
                <DetailBoolean
                  value={company.isRegistered}
                  trueLabel={t("common.status.yes")}
                  falseLabel={t("common.status.no")}
                />
              }
            />
          </div>
        </div>
      ))}
    </section>
  );
}
