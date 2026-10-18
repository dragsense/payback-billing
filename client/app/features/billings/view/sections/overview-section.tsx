import type { ReactNode } from "react";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { BILLING_TYPE_KEYS } from "../../format";
import type { TBillingWithDetails } from "../../api";
import { SectionHeading } from "./section-heading";

function Field({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-border/70 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">
        {value || t("common.status.dash")}
      </p>
    </div>
  );
}

export function OverviewSection({
  billing,
  action,
}: {
  billing: TBillingWithDetails;
  action?: ReactNode;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  return (
    <section id="overview" className="scroll-mt-20 space-y-3">
      <SectionHeading title={t("billings.detail.overview")} action={action} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border/70 p-4">
          <p className="text-xs text-muted-foreground">
            {t("common.fields.type")}
          </p>
          <p className="mt-1 text-sm font-medium">
            {BILLING_TYPE_KEYS[billing.type]
              ? t(BILLING_TYPE_KEYS[billing.type])
              : billing.type}
          </p>
        </div>
        <div className="rounded-xl border border-border/70 p-4">
          <p className="text-xs text-muted-foreground">
            {t("common.fields.currency")}
          </p>
          <p className="mt-1 text-sm font-medium">{billing.billingCurrency}</p>
        </div>
        <div className="rounded-xl border border-border/70 p-4">
          <p className="text-xs text-muted-foreground">
            {t("billings.fields.issuedAt")}
          </p>
          <p className="mt-1 text-sm font-medium">
            {formatDate(billing.issueDate)}
          </p>
        </div>
        <div className="rounded-xl border border-border/70 p-4">
          <p className="text-xs text-muted-foreground">
            {t("billings.fields.dueDate")}
          </p>
          <p className="mt-1 text-sm font-medium">
            {formatDate(billing.dueDate)}
          </p>
        </div>
        <Field
          label={t("billings.fields.invoice")}
          value={billing.invoiceRef}
        />
        <Field
          label={t("billings.fields.externalRef")}
          value={billing.externalRef}
        />
        <Field
          label={t("billings.fields.conversionRate")}
          value={
            billing.conversionRate != null
              ? `${billing.conversionRate}${billing.conversionCurrency ? ` ${billing.conversionCurrency}` : ""}`
              : undefined
          }
        />
      </div>
      {billing.description ? (
        <p className="text-sm text-muted-foreground">{billing.description}</p>
      ) : null}
    </section>
  );
}
