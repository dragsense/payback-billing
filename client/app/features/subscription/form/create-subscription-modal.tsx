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
import type { MutationOpComponentProps } from "~/ops";
import {
  CURRENCY_OPTIONS,
  FEATURE_OPTIONS,
  FREQUENCY_OPTIONS,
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
  const [sendBillingsToFBR, setSendBillingsToFBR] = useState(false);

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
      sendBillingsToFBR,
    } satisfies TCreateSubscriptionData);
    close();
  };

  return (
    <Modal
      open={isOpen}
      title="New subscription plan"
      description="Same plan fields as Payback (modules exclude chat)."
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : "Create failed"
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-subscription-form"
            disabled={isPending || !frequency.length}
          >
            {isPending ? "Saving…" : "Create plan"}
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
            <Label htmlFor="sub-title">Title</Label>
            <Input
              id="sub-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sub-desc">Description</Label>
            <Input
              id="sub-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            <div className="grid gap-2">
              <Label htmlFor="sub-status">Status</Label>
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
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sub-sort">Sort order</Label>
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
              <Label htmlFor="sub-price">Price</Label>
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
              <Label htmlFor="sub-color">Color</Label>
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
              <Label htmlFor="sub-discount">Discount %</Label>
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
              <Label htmlFor="sub-yearly">Yearly discount %</Label>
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
              <Label htmlFor="sub-integration">Integration fee</Label>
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
              <Label htmlFor="sub-trial">Trial days</Label>
              <Input
                id="sub-trial"
                type="number"
                min={0}
                value={trialPeriod}
                onChange={(e) => setTrialPeriod(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sub-currency">Billing currency</Label>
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
            <legend className="text-sm font-medium">Frequency</legend>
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
                  {value}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Features</legend>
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
                  {opt.label}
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
            Auto renewal
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sendBillingsToFBR}
              onChange={(e) => setSendBillingsToFBR(e.target.checked)}
            />
            Send billings to FBR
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
