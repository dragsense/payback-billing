import { Money } from "~/components/layout-ui";
import type { ReactNode } from "react";
import type { ISubscription } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";
import {
  CURRENCY_LABEL_KEYS,
  FEATURE_OPTIONS,
  FREQUENCY_LABEL_KEYS,
  STATUS_LABEL_KEYS,
} from "../form/options";

/**
 * `getSubscription` op component — opened with `open({ id })` from the list and
 * shows every field the plan carries, read-only. The row is already in hand
 * there, but the op refetches so a plan edited elsewhere still reads true.
 */
export function SubscriptionViewModal({
  isOpen,
  close,
  data,
  isPending,
  isError,
  error,
}: QueryOpComponentProps) {
  const { t } = useI18n();

  if (!isOpen) return null;

  const plan = data as ISubscription | null | undefined;

  return (
    <Modal
      open={isOpen}
      title={t("subscriptions.view.title")}
      description={plan?.title ?? undefined}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("subscriptions.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      {isPending && !plan ? (
        <p className="text-sm text-muted-foreground">
          {t("common.status.loading")}
        </p>
      ) : plan ? (
        <SubscriptionViewBody plan={plan} />
      ) : null}
    </Modal>
  );
}

function SubscriptionViewBody({ plan }: { plan: ISubscription }) {
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();

  const features = FEATURE_OPTIONS.filter((opt) =>
    plan.features?.includes(opt.value),
  );
  const currency = t(CURRENCY_LABEL_KEYS[plan.billingCurrency]);
  const money = (value: number | null | undefined) =>
    value == null ? null : (
      <Money value={Number(value)} currency={currency} />
    );
  const percent = (value: number | null | undefined) =>
    value == null ? null : `${Number(value)}%`;
  const bool = (value: boolean | null | undefined) =>
    value ? t("common.status.yes") : t("common.status.no");

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {plan.color ? (
          <span
            aria-hidden
            className="size-4 rounded-full border"
            style={{ backgroundColor: plan.color }}
          />
        ) : null}
        <Badge variant="outline">{t(STATUS_LABEL_KEYS[plan.status])}</Badge>
        {(plan.frequency ?? []).map((frequency) => (
          <Badge key={frequency} variant="secondary">
            {t(FREQUENCY_LABEL_KEYS[frequency])}
          </Badge>
        ))}
        <span className="text-sm font-semibold tabular-nums">
          {money(plan.price)}
        </span>
      </div>

      <Section title={t("subscriptions.view.sections.plan")}>
        <Rows>
          <Row label={t("subscriptions.fields.title")} value={plan.title} />
          <Row
            label={t("common.fields.description")}
            value={plan.description}
          />
          <Row
            label={t("subscriptions.fields.sortOrder")}
            value={plan.sortOrder == null ? null : String(plan.sortOrder)}
          />
          <Row label={t("subscriptions.fields.color")} value={plan.color} />
        </Rows>
      </Section>

      <Section title={t("subscriptions.view.sections.pricing")}>
        <Rows>
          <Row
            label={t("subscriptions.fields.price")}
            value={money(plan.price)}
          />
          <Row
            label={t("subscriptions.fields.billingCurrency")}
            value={currency}
          />
          <Row
            label={t("subscriptions.fields.discount")}
            value={percent(plan.discountPercentage)}
          />
          <Row
            label={t("subscriptions.fields.yearlyDiscount")}
            value={percent(plan.yearlyDiscount)}
          />
          <Row
            label={t("subscriptions.fields.integrationFee")}
            value={money(plan.integrationFee)}
          />
          <Row
            label={t("subscriptions.fields.trialDays")}
            value={plan.trialPeriod == null ? null : String(plan.trialPeriod)}
          />
          <Row
            label={t("subscriptions.fields.autoRenewal")}
            value={bool(plan.autoRenewal)}
          />
        </Rows>
      </Section>

      <Section title={t("subscriptions.view.sections.modules")}>
        <Rows>
          <Row
            label={t("subscriptions.fields.integrationTypes")}
            value={(plan.integrationTypes ?? []).join(", ") || null}
          />
          <Row
            label={t("subscriptions.fields.supportsCustomDomain")}
            value={bool(plan.supportsCustomDomain)}
          />
        </Rows>
        {features.length ? (
          <div className="flex flex-wrap gap-1">
            {features.map((opt) => (
              <Badge key={opt.value} variant="outline">
                {t(opt.labelKey)}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("subscriptions.noFeatures")}
          </p>
        )}
      </Section>

      {/* Copied onto every billing the plan generates, so they belong here. */}
      <Section title={t("subscriptions.view.sections.invoiceTax")}>
        <Rows>
          <Row label={t("invoiceTax.saleType")} value={plan.saleType} />
          <Row label={t("invoiceTax.uoM")} value={plan.uoM} />
          <Row label={t("invoiceTax.hsCode")} value={plan.hsCode} />
          <Row label={t("invoiceTax.itemNo")} value={plan.itemNo} />
          <Row label={t("invoiceTax.sroNo")} value={plan.sroNo} />
          <Row label={t("invoiceTax.taxRate")} value={percent(plan.taxRate)} />
          <Row
            label={t("invoiceTax.extraTax")}
            value={percent(plan.extraTax)}
          />
          <Row
            label={t("invoiceTax.furtherTax")}
            value={percent(plan.furtherTax)}
          />
          <Row
            label={t("invoiceTax.stWithheldAtSource")}
            value={percent(plan.stWithheldAtSource)}
          />
          <Row
            label={t("invoiceTax.fedPayable")}
            value={percent(plan.fedPayable)}
          />
        </Rows>
      </Section>

      <Section title={t("subscriptions.view.sections.record")}>
        <Rows>
          <Row
            label={t("common.fields.createdAt")}
            value={formatDateTime(new Date(plan.createdAt))}
          />
          <Row
            label={t("common.fields.updatedAt")}
            value={formatDateTime(new Date(plan.updatedAt))}
          />
        </Rows>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return (
    <dl className="divide-y divide-border/60 rounded-lg border border-border/70">
      {children}
    </dl>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-1 px-3 py-2 text-sm sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words">{value || t("common.status.dash")}</dd>
    </div>
  );
}
