import { useEffect, useState } from "react";
import {
  ESubscriptionBillingCurrency,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
  ESubscriptionStatus,
  type ISubscription,
  type TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isSubscription } from "./create-subscription-modal";
import {
  CURRENCY_OPTIONS,
  FEATURE_OPTIONS,
  FREQUENCY_LABEL_KEYS,
  FREQUENCY_OPTIONS,
  STATUS_LABEL_KEYS,
  STATUS_OPTIONS,
  toggleInList,
} from "./options";

const ALLOWED = new Set(Object.values(ESubscriptionFeatures));

function sanitizeFeatures(
  values: string[] | undefined,
): ESubscriptionFeatures[] {
  return (values ?? []).filter((v): v is ESubscriptionFeatures =>
    ALLOWED.has(v as ESubscriptionFeatures),
  );
}

export function EditSubscriptionModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isSubscription(payload) ? payload : null;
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
  const [frequency, setFrequency] = useState<ESubscriptionFrequency[]>([]);
  const [features, setFeatures] = useState<ESubscriptionFeatures[]>([]);
  const [autoRenewal, setAutoRenewal] = useState(false);
  const [trialPeriod, setTrialPeriod] = useState("");
  const [billingCurrency, setBillingCurrency] =
    useState<ESubscriptionBillingCurrency>(ESubscriptionBillingCurrency.USD);

  useEffect(() => {
    if (!row) return;
    setTitle(row.title);
    setDescription(row.description ?? "");
    setStatus(row.status);
    setSortOrder(String(row.sortOrder ?? 0));
    setColor(row.color ?? "#3366ff");
    setPrice(String(row.price));
    setDiscountPercentage(
      row.discountPercentage != null ? String(row.discountPercentage) : "",
    );
    setIntegrationFee(
      row.integrationFee != null ? String(row.integrationFee) : "",
    );
    setYearlyDiscount(
      row.yearlyDiscount != null ? String(row.yearlyDiscount) : "",
    );
    setFrequency(row.frequency ?? []);
    setFeatures(sanitizeFeatures(row.features as string[]));
    setAutoRenewal(row.autoRenewal ?? false);
    setTrialPeriod(row.trialPeriod != null ? String(row.trialPeriod) : "");
    setBillingCurrency(
      row.billingCurrency ?? ESubscriptionBillingCurrency.USD,
    );
  }, [row]);

  if (!isOpen || !row) return null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const body: TUpdateSubscriptionData & { id: string } = {
      id: row.id,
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
    };
    await submit(body);
    close();
  };

  return (
    <Modal
      open={isOpen}
      title={t("subscriptions.edit.title")}
      description={t("subscriptions.edit.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("subscriptions.edit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="edit-subscription-form"
            disabled={isPending || !frequency.length}
          >
            {isPending
              ? t("subscriptions.edit.submitting")
              : t("subscriptions.edit.submit")}
          </Button>
        </>
      }
    >
      <form
        id="edit-subscription-form"
        className="grid gap-4"
        onSubmit={(e) => void onSubmit(e)}
      >
          <div className="grid gap-2">
            <Label htmlFor="edit-sub-title">{t("subscriptions.fields.title")}</Label>
            <Input
              id="edit-sub-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-sub-desc">{t("subscriptions.fields.description")}</Label>
            <Input
              id="edit-sub-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="edit-sub-status">{t("subscriptions.fields.status")}</Label>
              <select
                id="edit-sub-status"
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
              <Label htmlFor="edit-sub-sort">{t("subscriptions.fields.sortOrder")}</Label>
              <Input
                id="edit-sub-sort"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="edit-sub-price">{t("subscriptions.fields.price")}</Label>
              <Input
                id="edit-sub-price"
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-sub-color">{t("subscriptions.fields.color")}</Label>
              <Input
                id="edit-sub-color"
                type="color"
                value={color.startsWith("#") ? color : "#3366ff"}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="edit-sub-discount">{t("subscriptions.fields.discount")}</Label>
              <Input
                id="edit-sub-discount"
                type="number"
                min={0}
                max={100}
                value={discountPercentage}
                onChange={(e) => setDiscountPercentage(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-sub-yearly">{t("subscriptions.fields.yearlyDiscount")}</Label>
              <Input
                id="edit-sub-yearly"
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
              <Label htmlFor="edit-sub-integration">{t("subscriptions.fields.integrationFee")}</Label>
              <Input
                id="edit-sub-integration"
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
              <Label htmlFor="edit-sub-trial">{t("subscriptions.fields.trialDays")}</Label>
              <Input
                id="edit-sub-trial"
                type="number"
                min={0}
                value={trialPeriod}
                onChange={(e) => setTrialPeriod(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-sub-currency">{t("subscriptions.fields.billingCurrency")}</Label>
              <select
                id="edit-sub-currency"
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
