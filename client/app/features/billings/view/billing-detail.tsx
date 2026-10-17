import { useState } from "react";
import {
  List,
  Paperclip,
  Pencil,
  Settings2,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import { EBillingType } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { BillingDetailNav } from "./billing-detail-nav";
import { BillingDetailSidebar } from "./billing-detail-sidebar";
import { BillingHistoryModal } from "./billing-history-modal";
import { LineItemsSection } from "./sections/line-items-section";
import { OverviewSection } from "./sections/overview-section";
import { SectionHeading } from "./sections/section-heading";
import { TaxSection } from "./sections/tax-section";
import { TotalsSection } from "./sections/totals-section";
import type { TBillingWithDetails } from "../api";

function SectionButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button type="button" size="sm" variant="outline" onClick={onClick}>
      <Icon className="size-3.5" />
      {label}
    </Button>
  );
}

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
  // A submitted invoice keeps its general information and display settings
  // editable, but its tax details and line items are final.
  const submitted = Boolean(billing?.submittedToTaxAuthority);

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
        <OverviewSection
          billing={billing}
          action={
            <>
              {editBilling.allowed && editGeneralInfo.allowed ? (
                <SectionButton
                  icon={Pencil}
                  label={t("billings.actions.editGeneralInfo")}
                  onClick={() => editGeneralInfo.open(billing)}
                />
              ) : null}
              {editInvoiceSettings.allowed ? (
                <SectionButton
                  icon={Settings2}
                  label={t("billings.actions.editInvoiceSettings")}
                  onClick={() => editInvoiceSettings.open(billing)}
                />
              ) : null}
            </>
          }
        />
        <TaxSection
          billing={billing}
          action={
            editBilling.allowed && !submitted && editTaxAmounts.allowed ? (
              <SectionButton
                icon={Pencil}
                label={t("billings.actions.editTaxAmounts")}
                onClick={() => editTaxAmounts.open(billing)}
              />
            ) : null
          }
        />
        <LineItemsSection
          lineItems={billing.lineItems ?? []}
          currency={billing.billingCurrency}
          locale={intlLocale}
          action={
            editBilling.allowed && !submitted && editLineItems.allowed ? (
              <SectionButton
                icon={List}
                label={t("billings.actions.editLineItems")}
                onClick={() => editLineItems.open(billing)}
              />
            ) : null
          }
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
          hideAmountInWords={billing.invoiceSettings?.hideAmountInWords}
          locale={intlLocale}
        />
        {billing.notes || editNotes.allowed ? (
          <section id="notes" className="scroll-mt-20 space-y-3">
            <SectionHeading
              title={t("common.fields.notes")}
              action={
                editNotes.allowed ? (
                  <SectionButton
                    icon={StickyNote}
                    label={t("billings.actions.editNotes")}
                    onClick={() => editNotes.open(billing)}
                  />
                ) : null
              }
            />
            <div className="rounded-xl border border-border/70 p-4">
              <p className="text-sm whitespace-pre-wrap">
                {billing.notes || t("common.status.dash")}
              </p>
            </div>
          </section>
        ) : null}
        {billing.documents?.length || editDocuments.allowed ? (
          <section id="documents" className="scroll-mt-20 space-y-3">
            <SectionHeading
              title={t("billings.documents.title")}
              action={
                editDocuments.allowed ? (
                  <SectionButton
                    icon={Paperclip}
                    label={t("billings.documents.edit")}
                    onClick={() => editDocuments.open(billing)}
                  />
                ) : null
              }
            />
            <div className="rounded-xl border border-border/70 p-4">
              {billing.documents?.length ? (
                <ul className="space-y-1">
                  {billing.documents.map((document) => (
                    <li key={document.id}>
                      <a
                        href={document.url}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-sm underline underline-offset-2"
                      >
                        {document.originalName ?? document.id}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("common.status.dash")}
                </p>
              )}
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
