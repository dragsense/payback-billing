import { ArrowUpRight, Pencil, Plus } from "lucide-react";
import { Link } from "react-router";
import { APP_ROUTES } from "~/config/routes.config";
import { useLevelRoute } from "~/lib/level-route";
import type { ICompany } from "@payback-billing/contracts";
import { DetailBoolean, DetailField } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";

/**
 * A company's details as a detail-page panel.
 *
 * Presentational only — the row is handed in by the host page. There is
 * deliberately no shared "company for user" op behind it: an NTN is not unique
 * across owners, so a company is only ever looked up through the record that
 * owns it (`?businessId=` / `?clientId=`), and each detail page declares that
 * query itself.
 */
export function CompanySection({
  company,
  title,
  emptyText,
  compact = false,
  onEdit,
  onCreate,
}: {
  company?: ICompany | null;
  title: string;
  /** Opens the company's own edit form; omitted where editing is not allowed. */
  onEdit?: (company: ICompany) => void;
  /** Shown when there is no company — opens the create form. */
  onCreate?: () => void;
  /** Host-provided copy — the same panel serves business and client pages. */
  emptyText: string;
  /** Single column, for narrow hosts such as a detail sidebar. */
  compact?: boolean;
}) {
  const { t } = useI18n();
  const toRoute = useLevelRoute();

  const heading = (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <div className="flex items-center gap-2">
        {company ? (
          <Button asChild variant="ghost" size="sm">
            <Link
              to={toRoute(APP_ROUTES.COMPANY_DETAIL).replace(":id", company.id)}
            >
              {t("companyInformation.detail.open")}
              <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        ) : null}
        {company && onEdit ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(company)}
          >
            <Pencil className="size-3.5" />
            {t("common.actions.edit")}
          </Button>
        ) : null}
      </div>
    </div>
  );

  if (!company) {
    return (
      <section id="company" className="scroll-mt-20 space-y-2">
        {heading}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4">
          <p className="text-sm text-muted-foreground">{emptyText}</p>
          {onCreate ? (
            <Button type="button" size="sm" onClick={onCreate}>
              <Plus className="size-3.5" />
              {t("companyInformation.create.submit")}
            </Button>
          ) : null}
        </div>
      </section>
    );
  }

  const fields: Array<[string, string | null | undefined]> = [
    [t("companyInformation.fields.companyName"), company.companyName],
    [t("companyInformation.fields.ntnOrCnic"), company.ntn],
    [t("businesses.fields.strn"), company.strn],
    [t("companyInformation.fields.phone"), company.companyPhoneNumber],
    [t("companyInformation.fields.email"), company.companyEmail],
    [t("companyInformation.fields.province"), company.companyProvince],
    [t("companyInformation.fields.country"), company.companyCountry],
    [t("companyInformation.fields.address"), company.companyAddress],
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
              value={company.isRegistered}
              trueLabel={t("common.status.yes")}
              falseLabel={t("common.status.no")}
            />
          }
        />
        {company.bankNotes ? (
          <DetailField
            label={t("companyInformation.fields.bankNotes")}
            value={company.bankNotes}
          />
        ) : null}
      </div>
    </section>
  );
}
