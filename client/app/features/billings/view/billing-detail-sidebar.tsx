import { Money } from "~/components/layout-ui";
import {
  Ban,
  Copy,
  History,
  Landmark,
  List,
  Mail,
  Paperclip,
  Pencil,
  Receipt,
  RotateCcw,
  Settings2,
  StickyNote,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router";
import { EBillingType, billingDisplayStatus } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { useSalesSettings } from "~/features/sales-settings";
import { InvoiceMenu } from "./invoice-menu";
import { useLevelRoute } from "~/lib/level-route";
import type { OpView } from "~/ops";
import {
  BILLING_STATUS_KEYS,
  billingStatusKey,
  formatMoney,
  isBillingCancellable,
  isBillingFailable,
  isBillingPayable,
  isBillingRefundable,
} from "../format";
import type { TBillingWithDetails } from "../api";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

export function BillingDetailSidebar({
  billing,
  editBilling,
  editGeneralInfo,
  editTaxAmounts,
  editLineItems,
  editInvoiceSettings,
  editNotes,
  editDocuments,
  pay,
  createReceiptAllowed,
  cashAccountReadAllowed,
  postReceipt,
  duplicate,
  sendEmail,
  sendIntegration,
  deleteBilling,
  cancelBilling,
  refundBilling,
  markFailed,
  onViewHistory,
}: {
  billing: TBillingWithDetails;
  editBilling: MutationOp;
  editGeneralInfo: MutationOp;
  editTaxAmounts: MutationOp;
  editLineItems: MutationOp;
  editInvoiceSettings: MutationOp;
  editNotes: MutationOp;
  editDocuments: MutationOp;
  pay: MutationOp;
  createReceiptAllowed: boolean;
  cashAccountReadAllowed: boolean;
  postReceipt: MutationOp;
  duplicate: MutationOp;
  sendEmail: MutationOp;
  sendIntegration: MutationOp;
  deleteBilling: MutationOp;
  cancelBilling: MutationOp;
  refundBilling: MutationOp;
  markFailed: MutationOp;
  /** Opens the history modal; omitted when the user can't read history. */
  onViewHistory?: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const navigate = useNavigate();
  const toRoute = useLevelRoute();
  const { clientReceipts } = useSalesSettings();

  // How it stands on its money is worked out, not read from a column.
  const status = billingDisplayStatus(billing);
  // A credit note is the client's credit — nothing on it is paid by them.
  const isCredit = billing.type === EBillingType.CREDIT_NOTE;
  const payable = !isCredit && isBillingPayable(status);
  const used =
    (Number(billing.paidAmount) || 0) +
    (isCredit ? Number(billing.creditAppliedAmount) || 0 : 0);
  // A submitted invoice keeps its general information and display settings
  // editable, but its tax details and line items are final.
  const submitted = Boolean(billing.submittedToTaxAuthority);
  const canEdit =
    (editBilling.allowed && editGeneralInfo.allowed) ||
    editInvoiceSettings.allowed ||
    editNotes.allowed ||
    editDocuments.allowed ||
    (editBilling.allowed &&
      !submitted &&
      (editTaxAmounts.allowed || editLineItems.allowed));

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Receipt className="size-6 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">{billing.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {BILLING_STATUS_KEYS[status]
              ? t(billingStatusKey(status, billing))
              : status}
          </p>
        </div>
      </div>

      <div className="space-y-1 border-t border-border/60 pt-3">
        <p className="text-xs text-muted-foreground">
          {t("billings.detail.recipient")}
        </p>
        {billing.company ? (
          <p className="text-sm">
            {billing.company.companyName ||
              [billing.company.user?.firstName, billing.company.user?.lastName]
                .filter(Boolean)
                .join(" ") ||
              t("common.status.dash")}
            {billing.company.user?.email ? (
              <span className="block text-xs text-muted-foreground">
                {billing.company.user.email}
              </span>
            ) : null}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("common.status.dash")}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-3">
        <div>
          <p className="text-xs text-muted-foreground">{t("common.fields.amount")}</p>
          <p className="text-sm font-semibold">
            {<Money value={Number(billing.amount)} currency={billing.billingCurrency} />}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">
            {t(isCredit ? "billings.fields.creditUsed" : "billings.fields.paidAmount")}
          </p>
          <p
            className={
              used > 0
                ? "text-sm font-semibold text-emerald-600 dark:text-emerald-400"
                : "text-sm font-semibold"
            }
          >
            {<Money value={used} currency={billing.billingCurrency} />}
          </p>
        </div>
      </div>


      {/* ── Focused edit actions ── */}
      {canEdit ? (
        <div className="space-y-2 border-t border-border/60 pt-3">
          <p className="text-xs font-medium text-muted-foreground">
            {t("billings.actions.editSection")}
          </p>
          <div className="flex flex-wrap gap-2">
            {editBilling.allowed && editGeneralInfo.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editGeneralInfo.open(billing)}
              >
                <Pencil className="size-3.5" />
                {t("billings.actions.editGeneralInfo")}
              </Button>
            ) : null}
            {editBilling.allowed && !submitted && editTaxAmounts.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editTaxAmounts.open(billing)}
              >
                <Pencil className="size-3.5" />
                {t("billings.actions.editTaxAmounts")}
              </Button>
            ) : null}
            {editBilling.allowed && !submitted && editLineItems.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editLineItems.open(billing)}
              >
                <List className="size-3.5" />
                {t("billings.actions.editLineItems")}
              </Button>
            ) : null}
            {editInvoiceSettings.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editInvoiceSettings.open(billing)}
              >
                <Settings2 className="size-3.5" />
                {t("billings.actions.editInvoiceSettings")}
              </Button>
            ) : null}
            {editNotes.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editNotes.open(billing)}
              >
                <StickyNote className="size-3.5" />
                {t("billings.actions.editNotes")}
              </Button>
            ) : null}
            {editDocuments.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editDocuments.open(billing)}
              >
                <Paperclip className="size-3.5" />
                {t("billings.documents.edit")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="space-y-2 border-t border-border/60 pt-4">
        {clientReceipts &&
        pay.allowed &&
        createReceiptAllowed &&
        cashAccountReadAllowed &&
        postReceipt.allowed &&
        billing.companyId &&
        payable ? (
          <Button type="button" className="w-full" onClick={() => pay.open(billing)}>
            <Wallet className="size-4" />
            {t("billings.actions.pay")}
          </Button>
        ) : null}
        {sendEmail.allowed ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={sendEmail.isPending}
            onClick={() =>
              void sendEmail
                .run({ id: billing.id })
                .catch(() => {})
            }
          >
            <Mail className="size-4" />
            {t("billings.actions.sendEmail")}
          </Button>
        ) : null}
        {sendIntegration.allowed ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => sendIntegration.open(billing)}
          >
            <Landmark className="size-4" />
            {t("billings.actions.sendToTaxAuthority")}
          </Button>
        ) : null}
        {duplicate.allowed ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={duplicate.isPending}
            onClick={() => duplicate.open(billing)}
          >
            <Copy className="size-4" />
            {t("billings.actions.duplicate")}
          </Button>
        ) : null}
        {onViewHistory ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={onViewHistory}
          >
            <History className="size-4" />
            {t("billings.actions.history")}
          </Button>
        ) : null}
        <InvoiceMenu billingId={billing.id} className="w-full" />
      </div>

      {billing.documents?.length ? (
        <section className="space-y-2 border-t border-border/60 pt-3">
          <h2 className="text-xs font-medium text-muted-foreground">
            {t("billings.documents.title")}
          </h2>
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
        </section>
      ) : null}

      {(!submitted &&
        ((refundBilling.allowed && isBillingRefundable(status)) ||
          (cancelBilling.allowed && isBillingCancellable(status)))) ||
      (markFailed.allowed && isBillingFailable(status)) ? (
        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
          {!submitted && refundBilling.allowed && isBillingRefundable(status) ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => refundBilling.open(billing)}
            >
              <RotateCcw className="size-3.5" />
              {t("billings.actions.refund")}
            </Button>
          ) : null}
          {!submitted && cancelBilling.allowed && isBillingCancellable(status) ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => cancelBilling.open(billing)}
            >
              <Ban className="size-3.5" />
              {t("billings.actions.cancel")}
            </Button>
          ) : null}
          {markFailed.allowed && isBillingFailable(status) ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => markFailed.open(billing)}
            >
              <XCircle className="size-3.5" />
              {t("billings.actions.fail")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {deleteBilling.allowed && !submitted ? (
        <div className="border-t border-border/60 pt-4">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full"
            disabled={deleteBilling.isPending}
            onClick={() =>
              void deleteBilling
                .run({ id: billing.id })
                .then(() => navigate(toRoute(APP_ROUTES.BILLINGS)))
                .catch(() => {})
            }
          >
            <Trash2 className="size-3.5" />
            {t("common.actions.delete")}
          </Button>
        </div>
      ) : null}
    </aside>
  );
}
