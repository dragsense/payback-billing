import { Money } from "~/components/layout-ui";
import {
  createStaffPaymentSchema,
  EStaffPayType,
  type IStaff,
  type IStaffPayment,
  type TCreateStaffPaymentData,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import {
  formatAmount,
  STAFF_PAY_TYPE_KEYS,
  STAFF_RATE_KEYS,
  todayIsoDate,
} from "../format";

/** Adding opens with the staff member; editing adds the payment to correct. */
export type StaffPaymentPayload =
  | IStaff
  | { staff: IStaff; payment: IStaffPayment };

const FORM_ID = "staff-payment-form";

/**
 * Records or corrects money handed over. The amount is never capped. What is
 * asked beside the date follows the pay type: hours for hourly staff (the
 * total is hours × their rate), the total for on-demand staff, and neither for
 * fixed staff, who take their monthly total from their salary.
 */
export function StaffPaymentModal({
  isOpen,
  isError,
  error,
  payload,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const data = payload as StaffPaymentPayload | null;
  if (!isOpen || !data) return null;

  const editing = "staff" in data;
  const staff = editing ? data.staff : data;
  const payment = editing ? data.payment : null;
  // A payment being corrected keeps the type it was made under.
  const payType = payment?.payType ?? staff.payType ?? EStaffPayType.FIXED;
  const isHourly = payType === EStaffPayType.HOURLY;
  const isOnDemand = payType === EStaffPayType.ON_DEMAND;
  const rate = staff.salary ?? 0;
  const amount = (value: number) => (
    <Money value={value} symbol={staff.currencySymbol} />
  );
  const name = staff.user
    ? `${staff.user.firstName ?? ""} ${staff.user.lastName ?? ""}`.trim()
    : "";

  return (
    <Modal
      open={isOpen}
      title={t(editing ? "staff.pay.editPayment" : "staff.pay.addPayment")}
      description={t("staff.pay.paymentHint", { name })}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("staff.pay.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {t(isPending ? "staff.pay.saving" : "staff.pay.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-sm">
          <p className="text-xs text-muted-foreground">
            {t(STAFF_PAY_TYPE_KEYS[payType])}
          </p>
          {/* On-demand staff have no salary to owe against — the total is typed below. */}
          {isOnDemand ? null : (
            <p className="font-medium tabular-nums">
              {amount(rate)}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {t(STAFF_RATE_KEYS[payType])}
              </span>
            </p>
          )}
          <p className="text-xs text-muted-foreground tabular-nums">
            {t("staff.pay.totalPaid")}: {amount(staff.totalPaid ?? 0)}
          </p>
        </div>

        <SchemaForm
          key={payment?.id ?? "new"}
          id={FORM_ID}
          schema={createStaffPaymentSchema}
          defaultValues={
            payment
              ? {
                  paymentDate: payment.paymentDate,
                  hours: payment.hours ?? undefined,
                  totalAmount: payment.totalAmount ?? undefined,
                  amount: payment.amount,
                  notes: payment.notes ?? "",
                }
              : { paymentDate: todayIsoDate() }
          }
          fieldConfig={{
            paymentDate: { label: t("staff.pay.paymentDate") },
            hours: {
              label: t("staff.pay.hours"),
              hidden: !isHourly,
            },
            totalAmount: {
              label: t("staff.pay.totalAmount"),
              hidden: !isOnDemand,
            },
            amount: { label: t("staff.pay.paidAmount") },
            notes: { label: t("staff.pay.notes") },
          }}
          className="grid gap-4"
          onSubmit={async (values) => {
            await submit({
              id: staff.id,
              paymentId: payment?.id,
              ...(values as TCreateStaffPaymentData),
            });
            close();
          }}
        >
          {({ fields, form }) => {
            const hours = Number(form.watch("hours"));
            // An untouched payment keeps the total it was recorded with; new
            // hours are priced at the current rate, as the server does.
            const hoursTotal =
              payment?.hours === hours && payment.totalAmount !== null
                ? payment.totalAmount
                : hours * rate;
            return (
              <>
                {fields.paymentDate}
                {fields.hours}
                {isHourly && hours > 0 ? (
                  <p className="-mt-2 text-xs text-muted-foreground tabular-nums">
                    {t("staff.pay.totalAmount")}: {amount(hoursTotal)}
                  </p>
                ) : null}
                {fields.totalAmount}
                {fields.amount}
                {fields.notes}
              </>
            );
          }}
        </SchemaForm>
      </div>
    </Modal>
  );
}
