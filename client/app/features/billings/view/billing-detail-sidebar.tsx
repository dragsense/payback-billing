import {
  Ban,
  Copy,
  FileText,
  History,
  Landmark,
  Mail,
  Pencil,
  Receipt,
  RotateCcw,
  StickyNote,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router";
import { EBillingStatus } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
import { useLevelRoute } from "~/lib/level-route";
import type { OpView } from "~/ops";
import {
  BILLING_STATUS_KEYS,
  formatMoney,
  isBillingCancellable,
  isBillingFailable,
  isBillingPayable,
  isBillingRefundable,
} from "../format";
import type { BillingDetailRow } from "./types";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

export function BillingDetailSidebar({
  billing,
  editBilling,
  editNotes,
  pay,
  duplicate,
  sendEmail,
  sendIntegration,
  deleteBilling,
  cancelBilling,
  refundBilling,
  markFailed,
  onViewHistory,
}: {
  billing: BillingDetailRow;
  editBilling: MutationOp;
  editNotes: MutationOp;
  pay: MutationOp;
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

  const invoiceUrl = `${API_BASE_URL}/billings/${billing.id}/invoice`;
  const payable = isBillingPayable(billing.status);

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
          <Receipt className="size-6 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">{billing.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {BILLING_STATUS_KEYS[billing.status]
              ? t(BILLING_STATUS_KEYS[billing.status])
              : billing.status}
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
            {formatMoney(Number(billing.amount), billing.billingCurrency, intlLocale)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{t("billings.fields.paidAmount")}</p>
          <p
            className={
              Number(billing.paidAmount ?? 0) > 0
                ? "text-sm font-semibold text-emerald-600 dark:text-emerald-400"
                : "text-sm font-semibold"
            }
          >
            {formatMoney(
              Number(billing.paidAmount ?? 0),
              billing.billingCurrency,
              intlLocale,
            )}
          </p>
        </div>
      </div>

      {billing.documents?.length ? (
        <div className="space-y-2 border-t border-border/60 pt-3">
          <p className="text-xs text-muted-foreground">{t("billings.pay.documents")}</p>
          <div className="flex flex-wrap gap-2">
            {billing.documents.map((doc) => (
              <a
                key={doc.id}
                href={doc.url}
                target="_blank"
                rel="noreferrer"
                className="block size-14 overflow-hidden rounded-md border"
                title={doc.originalName}
              >
                {doc.mimeType.startsWith("image/") ? (
                  <img src={doc.url} alt={doc.originalName} className="size-full object-cover" />
                ) : (
                  <FileText className="m-auto mt-4 size-6 text-muted-foreground" />
                )}
              </a>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
        {editBilling.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => editBilling.open(billing)}
          >
            <Pencil className="size-3.5" />
            {t("common.actions.edit")}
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
      </div>

      <div className="space-y-2 border-t border-border/60 pt-4">
        {pay.allowed && payable ? (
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
        <Button type="button" variant="secondary" className="w-full" asChild>
          <a href={invoiceUrl} target="_blank" rel="noreferrer">
            <FileText className="size-4" />
            {t("billings.actions.invoice")}
          </a>
        </Button>
      </div>

      {(refundBilling.allowed && isBillingRefundable(billing.status)) ||
      (cancelBilling.allowed && isBillingCancellable(billing.status)) ||
      (markFailed.allowed && isBillingFailable(billing.status)) ? (
        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
          {refundBilling.allowed && isBillingRefundable(billing.status) ? (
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
          {cancelBilling.allowed && isBillingCancellable(billing.status) ? (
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
          {markFailed.allowed && isBillingFailable(billing.status) ? (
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

      {deleteBilling.allowed ? (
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
