import type { IBillingTotals } from "@payback-billing/contracts";
import { DetailStat } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { formatMoney } from "../../format";

export function TotalsSection({
  totals,
  currency,
  locale,
}: {
  totals: IBillingTotals | null | undefined;
  currency: string | null | undefined;
  locale: string;
}) {
  const { t } = useI18n();
  const money = (n: number | undefined) => formatMoney(n ?? 0, currency, locale);

  return (
    <section id="totals" className="scroll-mt-20 space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("billings.detail.totals")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DetailStat
          label={t("billings.totals.subtotal")}
          value={money(totals?.subtotal)}
        />
        <DetailStat
          label={t("billings.totals.discount")}
          value={money(totals?.discountAmount)}
        />
        {/* FED replaces sales tax when set, so only one of these is non-zero. */}
        <DetailStat
          label={
            totals?.usesFed
              ? t("invoiceTax.fedPayable")
              : t("billings.totals.taxAmount")
          }
          value={money(totals?.mainTaxAmount)}
        />
        <DetailStat
          label={t("billings.totals.extraTax")}
          value={money(totals?.extraTaxAmount)}
        />
        <DetailStat
          label={t("billings.totals.furtherTax")}
          value={money(totals?.furtherTaxAmount)}
        />
        <DetailStat
          label={t("billings.totals.bedTax")}
          value={money(totals?.bedTaxAmount)}
        />
        <DetailStat
          label={t("billings.totals.withheld")}
          value={money(totals?.withholdingAmount)}
        />
        {/* The figure reported to the authority, before withholding. */}
        <DetailStat
          label={t("billings.totals.subTotal")}
          value={money(totals?.subTotal)}
        />
        <DetailStat
          label={t("billings.totals.total")}
          value={money(totals?.total)}
        />
        <DetailStat
          label={t("billings.totals.grandTotal")}
          value={money(totals?.grandTotal)}
        />
      </div>
    </section>
  );
}
