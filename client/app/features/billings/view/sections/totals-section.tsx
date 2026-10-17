import { Money } from "~/components/layout-ui";
import { amountInWords, type IBillingTotals } from "@payback-billing/contracts";
import type { ReactNode } from "react";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { formatMoney } from "../../format";

/**
 * The invoice's totals block, row by row, as the printed invoice and Payback's
 * billing view show it: only the rows that apply, each tax with its rate, and
 * deductions shown negative. Mirrors the order `calculateBillingTotals` works
 * in — sub total (what the authority is told), withholding, then what the
 * customer pays.
 *
 * A billing without line items (older subscription invoices) has nothing to
 * derive totals from, so it shows its stored amount as the total.
 */
export function TotalsSection({
  totals,
  amount,
  paidAmount,
  creditApplied,
  hasLineItems,
  currency,
  locale,
  hideAmountInWords,
}: {
  totals: IBillingTotals | null | undefined;
  amount: number;
  paidAmount: number;
  /**
   * Set on a credit note: what of its credit was set against invoices. Its
   * `paidAmount` is then what was paid back, and the rest is credit left.
   */
  creditApplied?: number;
  hasLineItems: boolean;
  currency: string | null | undefined;
  locale: string;
  /** The invoice setting that drops the spelled-out total. */
  hideAmountInWords?: boolean;
}) {
  const { t } = useI18n();
  /** `prefix` is "-" for a deduction, which is stored as a positive figure. */
  const money = (n: number, prefix = "") => (
    <Money value={n} currency={currency} prefix={prefix} />
  );
  const rate = (n: number) => ` (${Number(n.toFixed(2))}%)`;

  const payable = hasLineItems && totals ? totals.grandTotal : amount;
  const isCredit = creditApplied !== undefined;
  const used = paidAmount + (creditApplied ?? 0);
  const balance = Math.max(0, Math.round((payable - used) * 100) / 100);

  return (
    <section id="totals" className="scroll-mt-20 space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("billings.detail.totals")}
      </h2>
      <div className="ml-auto w-full max-w-md rounded-xl border border-border/70 bg-muted/20 p-4 text-sm">
        {hasLineItems && totals ? (
          <TotalsRows totals={totals} money={money} rate={rate} />
        ) : (
          <Row label={t("billings.totals.total")} value={money(amount)} final />
        )}

        {hideAmountInWords ? null : (
          <div className="mt-2 space-y-0.5 text-xs">
            <p className="text-muted-foreground">
              {t("billings.totals.amountInWords")}
            </p>
            <p className="font-medium">{amountInWords(payable, currency)}</p>
          </div>
        )}

        {isCredit ? (
          <div className="mt-3 space-y-1.5 border-t border-dashed border-border pt-3">
            {creditApplied! > 0 ? (
              <Row
                label={t("billings.fields.creditApplied")}
                value={money(creditApplied!, "-")}
              />
            ) : null}
            {paidAmount > 0 ? (
              <Row
                label={t("billings.fields.creditRefunded")}
                value={money(paidAmount, "-")}
              />
            ) : null}
            <Row
              label={t("billings.fields.creditLeft")}
              value={money(balance)}
              strong
            />
          </div>
        ) : paidAmount > 0 ? (
          <div className="mt-3 space-y-1.5 border-t border-dashed border-border pt-3">
            <Row
              label={t("billings.fields.paidAmount")}
              value={money(paidAmount, "-")}
            />
            <Row
              label={t("billings.fields.dueAmount")}
              value={money(balance)}
              strong
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function TotalsRows({
  totals,
  money,
  rate,
}: {
  totals: IBillingTotals;
  money: (n: number, prefix?: string) => ReactNode;
  rate: (n: number) => string;
}) {
  const { t } = useI18n();

  const hasWithholding = totals.withholdingAmount > 0;
  // Non-taxable items only join below the sub total when some items are taxable.
  const showNonTaxable =
    totals.taxableSubtotal > 0 && totals.nonTaxableSubtotal > 0;
  // The figure after taxes is only "the total" when nothing else is added to
  // it — with non-taxable items or bed tax still to come it is the taxable one.
  const splitTotal =
    showNonTaxable || (totals.bedTaxAmount > 0 && totals.taxableSubtotal > 0);
  const hasGrandTotalRows =
    showNonTaxable || totals.discountAmount > 0 || totals.bedTaxAmount > 0;

  return (
    <div className="space-y-1.5">
      <Row
        label={
          showNonTaxable
            ? t("billings.totals.taxableSubtotal")
            : t("billings.totals.subtotal")
        }
        value={money(
          showNonTaxable
            ? totals.subtotal - totals.nonTaxableSubtotal
            : totals.subtotal,
        )}
      />
      {totals.mainTaxAmount > 0 ? (
        <Row
          label={`${
            totals.usesFed
              ? t("billings.totals.fedPayable")
              : t("billings.totals.taxAmount")
          }${rate(totals.mainTaxRate)}`}
          value={money(totals.mainTaxAmount)}
        />
      ) : null}
      {totals.extraTaxAmount > 0 ? (
        <Row
          label={`${t("billings.totals.extraTax")}${rate(totals.extraTaxRate)}`}
          value={money(totals.extraTaxAmount)}
        />
      ) : null}
      {totals.furtherTaxAmount > 0 ? (
        <Row
          label={`${t("billings.totals.furtherTax")}${rate(totals.furtherTaxRate)}`}
          value={money(totals.furtherTaxAmount)}
        />
      ) : null}

      <Divider />
      {/* The figure reported to the authority, before withholding. */}
      <Row
        label={
          hasWithholding
            ? t("billings.totals.subTotal")
            : splitTotal
              ? t("billings.totals.taxableTotal")
              : t("billings.totals.total")
        }
        value={money(totals.subTotal)}
        strong
        final={!hasWithholding && !hasGrandTotalRows}
      />

      {hasWithholding ? (
        <>
          <Row
            label={`${t("billings.totals.withheld")}${rate(totals.withholdingRate)}`}
            value={money(totals.withholdingAmount, "-")}
          />
          <Row
            label={
              splitTotal
                ? t("billings.totals.taxableTotal")
                : t("billings.totals.total")
            }
            value={money(totals.total)}
            strong
            final={!hasGrandTotalRows}
          />
        </>
      ) : null}

      {hasGrandTotalRows ? (
        <>
          {showNonTaxable ? (
            <Row
              label={t("billings.totals.nonTaxableSubtotal")}
              value={money(totals.nonTaxableSubtotal)}
            />
          ) : null}
          {/* On the line items before any tax, taxable and non-taxable alike. */}
          {totals.bedTaxAmount > 0 ? (
            <Row
              label={`${t("billings.totals.bedTax")}${rate(totals.bedTaxRate)}`}
              value={money(totals.bedTaxAmount)}
            />
          ) : null}
          {/* Everything charged, bed tax included — what the discount comes
              off. Without a discount the grand total says the same thing. */}
          {showNonTaxable || totals.discountAmount > 0 ? (
            <Row
              label={t("billings.totals.total")}
              value={money(totals.combinedTotal)}
              strong
            />
          ) : null}
          {totals.discountAmount > 0 ? (
            <Row
              label={`${t("billings.totals.discount")}${rate(totals.discountRate)}`}
              value={money(totals.discountAmount, "-")}
            />
          ) : null}
          <Divider />
          <Row
            label={t("billings.totals.grandTotal")}
            value={money(totals.grandTotal)}
            final
          />
        </>
      ) : null}
    </div>
  );
}

function Divider() {
  return <div className="my-2 border-t border-border/70" />;
}

function Row({
  label,
  value,
  strong,
  final,
}: {
  label: ReactNode;
  value: ReactNode;
  strong?: boolean;
  /** The amount actually payable — emphasised. */
  final?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4",
        final ? "text-base font-semibold" : strong ? "font-medium" : "text-muted-foreground",
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          "tabular-nums",
          final ? "text-green-600 dark:text-green-500" : "text-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}
