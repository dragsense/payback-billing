import { useState } from "react";
import { EBillingType } from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { BillingDetailNav } from "./billing-detail-nav";
import { BillingDetailSidebar } from "./billing-detail-sidebar";
import { BillingHistoryModal } from "./billing-history-modal";
import { LineItemsSection } from "./sections/line-items-section";
import { OverviewSection } from "./sections/overview-section";
import { TaxSection } from "./sections/tax-section";
import { TotalsSection } from "./sections/totals-section";
import type { TBillingWithDetails } from "../api";

export function BillingDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const editBilling = useOp(store, "updateBilling");
  const editGeneralInfo = useOp(store, "updateBillingGeneralInfo");
  const editTaxAmounts = useOp(store, "updateBillingTaxAmounts");
  const editLineItems = useOp(store, "updateBillingLineItems");
  const editInvoiceSettings = useOp(store, "updateBillingInvoiceSettings");
  const editNotes = useOp(store, "updateBillingNotes");
  const editDocuments = useOp(store, "updateBillingDocuments");
  const pay = useOp(store, "createBillingReceipt");
  const postReceipt = useOp(store, "postBillingReceipt");
  const createReceipt = useOp(store, "createClientReceipt");
  const cashAccounts = useOp(store, "listCashAccountOptions");
  const duplicate = useOp(store, "duplicateBilling");
  const sendEmail = useOp(store, "sendBillingEmail");
  const sendIntegration = useOp(store, "sendBillingIntegration");
  const deleteBilling = useOp(store, "deleteBilling");
  const cancelBilling = useOp(store, "cancelBilling");
  const refundBilling = useOp(store, "refundBilling");
  const markFailed = useOp(store, "markBillingFailed");
  const historyOp = useOp(store, "getBillingHistory");
  const [historyOpen, setHistoryOpen] = useState(false);

  const billing = data as TBillingWithDetails | null | undefined;

  if (
    editBilling.kind !== "mutation" ||
    editGeneralInfo.kind !== "mutation" ||
    editTaxAmounts.kind !== "mutation" ||
    editLineItems.kind !== "mutation" ||
    editInvoiceSettings.kind !== "mutation" ||
    editNotes.kind !== "mutation" ||
    editDocuments.kind !== "mutation" ||
    pay.kind !== "mutation" ||
    postReceipt.kind !== "mutation" ||
    duplicate.kind !== "mutation" ||
    sendEmail.kind !== "mutation" ||
    sendIntegration.kind !== "mutation" ||
    deleteBilling.kind !== "mutation" ||
    cancelBilling.kind !== "mutation" ||
    refundBilling.kind !== "mutation" ||
    markFailed.kind !== "mutation"
  ) {
    return null;
  }

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("billings.detail.loadFailed")
        : null;

  if (isPending && !billing) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("billings.detail.loading")}
      </p>
    );
  }

  if (errorMessage || !billing) {
    return (
      <p className="text-sm text-destructive">
        {errorMessage ?? t("billings.notFound")}
      </p>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <BillingDetailSidebar
        billing={billing}
        editBilling={editBilling}
        editGeneralInfo={editGeneralInfo}
        editTaxAmounts={editTaxAmounts}
        editLineItems={editLineItems}
        editInvoiceSettings={editInvoiceSettings}
        editNotes={editNotes}
        editDocuments={editDocuments}
        pay={pay}
        createReceiptAllowed={createReceipt.allowed}
        cashAccountReadAllowed={cashAccounts.allowed}
        postReceipt={postReceipt}
        duplicate={duplicate}
        sendEmail={sendEmail}
        sendIntegration={sendIntegration}
        deleteBilling={deleteBilling}
        cancelBilling={cancelBilling}
        refundBilling={refundBilling}
        markFailed={markFailed}
        onViewHistory={
          historyOp.allowed ? () => setHistoryOpen(true) : undefined
        }
      />

      <div className="min-w-0 space-y-6">
        <BillingDetailNav />
        <OverviewSection billing={billing} />
        <TaxSection billing={billing} />
        <LineItemsSection
          lineItems={billing.lineItems ?? []}
          currency={billing.billingCurrency}
          locale={intlLocale}
        />
        <TotalsSection
          totals={billing.totals}
          amount={Number(billing.amount) || 0}
          paidAmount={Number(billing.paidAmount) || 0}
          creditApplied={
            billing.type === EBillingType.CREDIT_NOTE
              ? Number(billing.creditAppliedAmount) || 0
              : undefined
          }
          hasLineItems={(billing.lineItems?.length ?? 0) > 0}
          currency={billing.billingCurrency}
          locale={intlLocale}
        />
        {billing.notes ? (
          <section id="notes" className="scroll-mt-20 space-y-3">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("common.fields.notes")}
            </h2>
            <div className="rounded-xl border border-border/70 p-4">
              <p className="text-sm whitespace-pre-wrap">{billing.notes}</p>
            </div>
          </section>
        ) : null}
      </div>

      <BillingHistoryModal
        store={store}
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        billingId={billing.id}
      />
    </div>
  );
}
