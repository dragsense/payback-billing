import type { ReactNode } from "react";
import { useI18n } from "~/hooks";
import type { TBillingWithDetails } from "../../api";
import { SectionHeading } from "./section-heading";

/**
 * The filing fields carried on the billing itself — HS code, UoM, sale type,
 * SRO/item numbers and the tax rates. These go to the tax authority with the
 * invoice, so the detail page shows them even when empty (a blank HS code is
 * itself worth seeing before submitting).
 */
export function TaxSection({
  billing,
  action,
}: {
  billing: TBillingWithDetails;
  action?: ReactNode;
}) {
  const { t } = useI18n();

  const fields: { label: string; value: string | null | undefined }[] = [
    {
      label: t("invoiceTax.taxRate"),
      value: billing.taxRate != null ? `${billing.taxRate}%` : null,
    },
    { label: t("invoiceTax.saleType"), value: billing.saleType },
    { label: t("invoiceTax.uoM"), value: billing.uoM },
    { label: t("invoiceTax.hsCode"), value: billing.hsCode },
    { label: t("invoiceTax.sroNo"), value: billing.sroNo },
    { label: t("invoiceTax.itemNo"), value: billing.itemNo },
    {
      label: t("invoiceTax.extraTax"),
      value: billing.extraTax != null ? `${billing.extraTax}%` : null,
    },
    {
      label: t("invoiceTax.furtherTax"),
      value: billing.furtherTax != null ? `${billing.furtherTax}%` : null,
    },
    {
      label: t("invoiceTax.stWithheldAtSource"),
      value:
        billing.stWithheldAtSource != null
          ? `${billing.stWithheldAtSource}%`
          : null,
    },
    {
      label: t("billings.totals.bedTax"),
      value: billing.bedTax != null ? `${billing.bedTax}%` : null,
    },
  ];

  return (
    <section id="tax" className="scroll-mt-20 space-y-3">
      <SectionHeading title={t("invoiceTax.title")} action={action} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map((field) => (
          <div
            key={field.label}
            className="rounded-xl border border-border/70 p-4"
          >
            <p className="text-xs text-muted-foreground">{field.label}</p>
            <p className="mt-1 text-sm font-medium">
              {field.value || t("common.status.dash")}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
