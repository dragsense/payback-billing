import { useState } from "react";
import {
  ESubscriptionBillingCurrency,
  ESubscriptionFrequency,
  ESubscriptionStatus,
  type ISubscription,
  type TCreateSubscriptionData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import {
  CURRENCY_OPTIONS,
  FEATURE_OPTIONS,
  FREQUENCY_LABEL_KEYS,
  FREQUENCY_OPTIONS,
  STATUS_LABEL_KEYS,
  STATUS_OPTIONS,
  toggleInList,
} from "./options";

export function CreateSubscriptionModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ESubscriptionStatus>(
    ESubscriptionStatus.ACTIVE,
  );
  const [sortOrder, setSortOrder] = useState("0");
  const [color, setColor] = useState("#3366ff");
  const [price, setPrice] = useState("0");
  const [discountPercentage, setDiscountPercentage] = useState("");
  const [integrationFee, setIntegrationFee] = useState("");
  const [yearlyDiscount, setYearlyDiscount] = useState("");
  const [frequency, setFrequency] = useState<ESubscriptionFrequency[]>([
    ESubscriptionFrequency.MONTHLY,
  ]);
  const [features, setFeatures] = useState<TCreateSubscriptionData["features"]>(
    [],
  );
  const [autoRenewal, setAutoRenewal] = useState(false);
  const [trialPeriod, setTrialPeriod] = useState("");
  const [billingCurrency, setBillingCurrency] =
    useState<ESubscriptionBillingCurrency>(ESubscriptionBillingCurrency.USD);

  if (!isOpen) return null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submit({
      title: title.trim(),
      description: description.trim() || null,
      status,
      sortOrder: Number(sortOrder) || 0,
      color: color.trim() || null,
      price: Number(price),
      discountPercentage: discountPercentage
        ? Number(discountPercentage)
        : null,
      integrationFee: integrationFee ? Number(integrationFee) : null,
      yearlyDiscount: yearlyDiscount ? Number(yearlyDiscount) : null,
      frequency,
      features,
      autoRenewal,
      trialPeriod: trialPeriod ? Number(trialPeriod) : null,
      billingCurrency,
    } satisfies TCreateSubscriptionData);
    close();
  };

  return (
    <Modal
      open={isOpen}
      title={t("subscriptions.create.title")}
      description={t("subscriptions.create.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("subscriptions.create.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="create-subscription-form"
            disabled={isPending || !frequency.length}
          >
            {isPending
              ? t("subscriptions.create.submitting")
              : t("subscriptions.create.submit")}
          </Button>
        </>
      }
    >
      <form
        id="create-subscription-form"
        className="grid gap-4"
        onSubmit={(e) => void onSubmit(e)}
      >
          <div className="grid gap-2">
            <Label htmlFor="sub-title">{t("subscriptions.fields.title")}</Label>
            <Input
              id="sub-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sub-desc">{t("subscriptions.fields.description")}</Label>
            <Input
              id="sub-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sub-status">{t("subscriptions.fields.status")}</Label>
              <select
                id="sub-status"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as ESubscriptionStatus)
                }
                required
              >
                {STATUS_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {t(STATUS_LABEL_KEYS[value])}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sub-sort">{t("subscriptions.fields.sortOrder")}</Label>
              <Input
                id="sub-sort"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sub-price">{t("subscriptions.fields.price")}</Label>
              <Input
                id="sub-price"
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sub-color">{t("subscriptions.fields.color")}</Label>
              <Input
                id="sub-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sub-discount">{t("subscriptions.fields.discount")}</Label>
              <Input
                id="sub-discount"
                type="number"
                min={0}
                max={100}
                value={discountPercentage}
                onChange={(e) => setDiscountPercentage(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sub-yearly">{t("subscriptions.fields.yearlyDiscount")}</Label>
              <Input
                id="sub-yearly"
                type="number"
                min={0}
                max={100}
                value={yearlyDiscount}
                onChange={(e) => setYearlyDiscount(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sub-integration">{t("subscriptions.fields.integrationFee")}</Label>
              <Input
                id="sub-integration"
                type="number"
                min={0}
                step="0.01"
                value={integrationFee}
                onChange={(e) => setIntegrationFee(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sub-trial">{t("subscriptions.fields.trialDays")}</Label>
              <Input
                id="sub-trial"
                type="number"
                min={0}
                value={trialPeriod}
                onChange={(e) => setTrialPeriod(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sub-currency">{t("subscriptions.fields.billingCurrency")}</Label>
              <select
                id="sub-currency"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={billingCurrency}
                onChange={(e) =>
                  setBillingCurrency(
                    e.target.value as ESubscriptionBillingCurrency,
                  )
                }
              >
                {CURRENCY_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">{t("subscriptions.fields.frequency")}</legend>
            <div className="flex flex-wrap gap-3">
              {FREQUENCY_OPTIONS.map((value) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={frequency.includes(value)}
                    onChange={(e) =>
                      setFrequency(
                        toggleInList(frequency, value, e.target.checked),
                      )
                    }
                  />
                  {t(FREQUENCY_LABEL_KEYS[value])}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">{t("subscriptions.fields.features")}</legend>
            <div className="flex flex-wrap gap-3">
              {FEATURE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={features.includes(opt.value)}
                    onChange={(e) =>
                      setFeatures(
                        toggleInList(features, opt.value, e.target.checked),
                      )
                    }
                  />
                  {t(opt.labelKey)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoRenewal}
              onChange={(e) => setAutoRenewal(e.target.checked)}
            />
            {t("subscriptions.fields.autoRenewal")}
          </label>
      </form>
    </Modal>
  );
}

export function isSubscription(value: unknown): value is ISubscription {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "title" in value &&
      "features" in value,
  );
}
