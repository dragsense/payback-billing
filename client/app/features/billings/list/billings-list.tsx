import {
  EBillingStatus,
  EBillingType,
  PAYMENT_FILTERS,
  billingDisplayStatus,
  billingListQuerySchema,
  type IBilling,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  Ban,
  Building2,
  CalendarClock,
  CalendarDays,
  Copy,
  FileText,
  History,
  Landmark,
  Mail,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  StickyNote,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ListFilters } from "~/components/form-ui";
import {
  ListPagination,
  ListStats,
  RestoreRowButton,

  Money,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Skeleton } from "~/components/ui/skeleton";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useSalesSettings } from "~/features/sales-settings";
import type { TranslationKey } from "~/locales";
import { InvoiceMenu } from "../view/invoice-menu";
import { useLevelRoute } from "~/lib/level-route";
import { cn } from "~/lib/utils";
import {
  useOp,
  type OpsStore,
  type QueryOpComponentProps,
} from "~/ops";
import {
  BILLING_STATUS_KEYS,
  billingStatusKey,
  BILLING_STATUS_VARIANTS,
  BILLING_TYPE_KEYS,
  formatMoney,
  isBillingCancellable,
  isBillingFailable,
  isBillingOverdue,
  isBillingPayable,
  isBillingRefundable,
} from "../format";
import { BillingHistoryModal } from "../view/billing-history-modal";

/**
 * Billings as a stacked list of rows rather than a wide table, so it never
 * scrolls sideways: identity and dates on the left, money on the right, and the
 * actions wrapping underneath on narrow screens. Every action the detail page
 * offers is available here too — the common ones as buttons, the rest under
 * "More".
 */
export function BillingsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const [historyId, setHistoryId] = useState<string | null>(null);
  const showDeleted = params.deleted === true;
  const page = data as IPaginatedResponse<IBilling> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("billings.loadFailed")
        : null;

  return (
    // Its own screen-high panel: filters pinned on top, pagination pinned at
    // the bottom, and only the rows in between scroll.
    <div className="flex  flex-col gap-3 overflow-hidden">
      <div className="shrink-0">
      <ListFilters
        schema={billingListQuerySchema}
        params={params}
        setParams={setParams}
        names={[
          "search",
          "status",
          "paymentStatus",
          "type",
          "billingCurrency",
          "amountMin",
          "amountMax",
          "issueDate",
          "dueDate",
        ]}
        groups={[["amountMin", "amountMax"]]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("billings.searchPlaceholder"),
          },
          status: {
            label: t("common.fields.status"),
            placeholder: t("billings.allStatuses"),
            options: [
              EBillingStatus.PENDING,
              EBillingStatus.CANCELLED,
              EBillingStatus.REFUNDED,
              EBillingStatus.FAILED,
            ].map((status) => ({
              label: t(BILLING_STATUS_KEYS[status]),
              value: status,
            })),
          },
          paymentStatus: {
            label: t("billings.filters.payment"),
            placeholder: t("billings.filters.anyPayment"),
            options: PAYMENT_FILTERS.map((value) => ({
              label: t(`billings.filters.${value}` as TranslationKey),
              value,
            })),
          },
          type: { label: t("common.fields.type") },
          billingCurrency: { label: t("common.fields.currency") },
          amountMin: { label: t("billings.filters.amountMin") },
          amountMax: { label: t("billings.filters.amountMax") },
          issueDate: { label: t("billings.fields.issuedAt") },
          dueDate: { label: t("common.fields.dueDate") },
        }}
      />
      <ListStats store={store} name="listBillings" className="mb-0" />
      </div>

      <div className="flex-1  pr-1">
      {errorMessage ? (
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          {errorMessage}
        </p>
      ) : isPending && rows.length === 0 ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t("billings.empty")}
        </p>
      ) : (
        // A size container: rows lay out by the width they actually get (full
        // page vs. beside a sidebar), not by the screen width.
        <ul className="@container grid gap-3">
          {rows.map((billing) => (
            <BillingRow
              key={billing.id}
              billing={billing}
              store={store}
              showDeleted={showDeleted}
              onHistory={() => setHistoryId(billing.id)}
            />
          ))}
        </ul>
      )}
      </div>

      {page ? (
        <div className="shrink-0">
        <ListPagination
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({
              ...params,
              page: Math.max(1, Number(params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            setParams({
              ...params,
              page: Number(params.page ?? 1) + 1,
            })
          }
        />
        </div>
      ) : null}

      <BillingHistoryModal
        store={store}
        open={historyId !== null}
        onClose={() => setHistoryId(null)}
        billingId={historyId}
      />
    </div>
  );
}

function BillingRow({
  billing,
  store,
  showDeleted,
  onHistory,
}: {
  billing: IBilling;
  store: OpsStore;
  showDeleted: boolean;
  onHistory: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const { formatDate } = useDateFormat();
  const toRoute = useLevelRoute();

  const editBilling = useOp(store, "updateBilling");
  const editNotes = useOp(store, "updateBillingNotes");
  const pay = useOp(store, "createBillingReceipt");
  const postReceipt = useOp(store, "postBillingReceipt");
  const createReceipt = useOp(store, "createClientReceipt");
  const cashAccounts = useOp(store, "listCashAccountOptions");
  const cancelBilling = useOp(store, "cancelBilling");
  const refundBilling = useOp(store, "refundBilling");
  const markFailed = useOp(store, "markBillingFailed");
  const duplicate = useOp(store, "duplicateBilling");
  const deleteBilling = useOp(store, "deleteBilling");
  const sendEmail = useOp(store, "sendBillingEmail");
  const sendIntegration = useOp(store, "sendBillingIntegration");
  const restore = useOp(store, "restoreBilling");
  const historyOp = useOp(store, "getBillingHistory");

  // How it stands on its money is worked out, not read from a column.
  const status = billingDisplayStatus(billing);
  // A submitted invoice cannot be cancelled, deleted, or fully edited.
  const submitted = Boolean(billing.submittedToTaxAuthority);
  const currency = billing.billingCurrency;
  const money = (value: number) => <Money value={value} currency={currency} />;
  const total = billing.totals?.grandTotal ?? Number(billing.amount);
  const subtotal = billing.totals?.subtotal ?? Number(billing.amount);
  // A credit note is the client's credit: what is used of it (set against
  // invoices or paid back) and what is left — never an amount due.
  const isCredit = billing.type === EBillingType.CREDIT_NOTE;
  const paid =
    (Number(billing.paidAmount) || 0) +
    (isCredit ? Number(billing.creditAppliedAmount) || 0 : 0);
  const tax = Math.max(0, Math.round((total - subtotal) * 100) / 100);
  const due = Math.max(0, Math.round((total - paid) * 100) / 100);
  const overdue = Boolean(billing.isOverdue);
  const detailHref = toRoute(APP_ROUTES.BILLING_DETAIL).replace(
    ":id",
    billing.id,
  );
  // Company name, else the owner's name — never blank when a company is set.
  const owner = billing.company?.user;
  const recipientName =
    billing.company?.companyName ||
    [owner?.firstName, owner?.lastName].filter(Boolean).join(" ") ||
    owner?.email ||
    null;
  const typeKey = BILLING_TYPE_KEYS[billing.type as EBillingType];

  const { clientReceipts } = useSalesSettings();
  const canPay =
    clientReceipts &&
    pay.allowed &&
    createReceipt.allowed &&
    postReceipt.allowed &&
    cashAccounts.allowed &&
    Boolean(billing.companyId) &&
    !isCredit &&
    isBillingPayable(status);
  const canRefund = !submitted && refundBilling.allowed && isBillingRefundable(status);
  const canCancel = !submitted && cancelBilling.allowed && isBillingCancellable(status);
  const canFail = markFailed.allowed && isBillingFailable(status);
  const hasStatusActions = canRefund || canCancel || canFail;

  return (
    <li
      className={cn(
        "rounded-xl border bg-card p-4 shadow-xs transition-colors hover:bg-muted/30",
        overdue && "border-l-4 border-l-destructive",
      )}
    >
      <div className="flex flex-col gap-4 @4xl:flex-row @4xl:items-start @4xl:justify-between">
        {/* Identity: title, status, invoice no., type, recipient, dates. */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={detailHref}
              className="truncate font-medium hover:underline"
            >
              {billing.title}
            </Link>
            <Badge variant={BILLING_STATUS_VARIANTS[status] ?? "secondary"}>
              {BILLING_STATUS_KEYS[status]
                ? t(billingStatusKey(status, billing))
                : billing.status.replaceAll("_", " ")}
            </Badge>
            {typeKey ? <Badge variant="outline">{t(typeKey)}</Badge> : null}
          </div>
          {/* The recipient — billings are issued to a company. */}
          {recipientName ? (
            <p className="flex min-w-0 items-center gap-1.5 text-sm">
              <Building2 className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium">{recipientName}</span>
              {billing.company?.ntn ? (
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  · {billing.company.ntn}
                </span>
              ) : null}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {billing.invoiceRef ? (
              <span className="font-mono">#{billing.invoiceRef}</span>
            ) : null}
            <span>
              {t("billings.fields.currency")}: {currency}
            </span>
            {billing.taxRate != null ? (
              <span>
                {t("billings.fields.taxRate")}: {Number(billing.taxRate)}%
              </span>
            ) : null}
            {billing.issueDate ? (
              <Meta icon={<CalendarDays className="size-3.5" />}>
                {t("billings.fields.issuedAt")}: {formatDate(billing.issueDate)}
              </Meta>
            ) : null}
            {billing.dueDate ? (
              <Meta
                icon={<CalendarClock className="size-3.5" />}
                className={cn(overdue && "font-medium text-destructive")}
              >
                {t("billings.fields.dueDate")}: {formatDate(billing.dueDate)}
              </Meta>
            ) : null}
          </div>
        </div>

        {/* Money: subtotal → tax → total, then paid and still owed. */}
        <dl className="grid grid-cols-3 gap-x-5 gap-y-2 @xl:grid-cols-5 @4xl:shrink-0 @4xl:text-right">
          <Amount label={t("billings.totals.subtotal")} value={money(subtotal)} />
          <Amount label={t("billings.totals.taxAmount")} value={money(tax)} />
          <Amount
            label={t("billings.fields.totalAmount")}
            value={money(total)}
            strong
          />
          <Amount
            label={t(isCredit ? "billings.fields.creditUsed" : "billings.fields.paidAmount")}
            value={money(paid)}
            className={cn(
              paid > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground",
            )}
          />
          <Amount
            label={t(isCredit ? "billings.fields.creditLeft" : "billings.fields.dueAmount")}
            value={money(due)}
            strong={due > 0}
            className={cn(
              due === 0 && "text-muted-foreground",
              due > 0 && isCredit && "text-emerald-600 dark:text-emerald-400",
              due > 0 && overdue && "text-destructive",
            )}
          />
        </dl>
      </div>

      {/* Actions wrap under the row instead of widening it. */}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t pt-3">
        {showDeleted ? (
          <RestoreRowButton op={restore} id={billing.id} />
        ) : (
          <>
            <InvoiceMenu billingId={billing.id} variant="ghost" size="sm" />
            {editBilling.allowed && !submitted ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => editBilling.open(billing)}
              >
                <Pencil className="size-3.5" />
                {t("common.actions.edit")}
              </Button>
            ) : null}
            {canPay ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => pay.open(billing)}
              >
                <Wallet className="size-3.5" />
                {t("billings.actions.pay")}
              </Button>
            ) : null}
            <Button type="button" variant="outline" size="sm" asChild>
              <Link to={detailHref}>{t("billings.actions.details")}</Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title={t("common.actions.more")}
                  aria-label={t("common.actions.more")}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {editNotes.allowed ? (
                  <DropdownMenuItem onSelect={() => editNotes.open(billing)}>
                    <StickyNote className="size-4" />
                    {t("billings.actions.editNotes")}
                  </DropdownMenuItem>
                ) : null}
                {sendEmail.allowed && sendEmail.kind === "mutation" ? (
                  <DropdownMenuItem
                    disabled={sendEmail.isPending}
                    onSelect={() =>
                      void sendEmail.run({ id: billing.id }).catch(() => {})
                    }
                  >
                    <Mail className="size-4" />
                    {t("billings.actions.sendEmail")}
                  </DropdownMenuItem>
                ) : null}
                {sendIntegration.allowed ? (
                  <DropdownMenuItem
                    onSelect={() => sendIntegration.open(billing)}
                  >
                    <Landmark className="size-4" />
                    {t("billings.actions.sendToTaxAuthority")}
                  </DropdownMenuItem>
                ) : null}
                {duplicate.allowed ? (
                  <DropdownMenuItem onSelect={() => duplicate.open(billing)}>
                    <Copy className="size-4" />
                    {t("billings.actions.duplicate")}
                  </DropdownMenuItem>
                ) : null}
                {historyOp.allowed ? (
                  <DropdownMenuItem onSelect={onHistory}>
                    <History className="size-4" />
                    {t("billings.actions.history")}
                  </DropdownMenuItem>
                ) : null}

                {hasStatusActions ? <DropdownMenuSeparator /> : null}
                {canRefund ? (
                  <DropdownMenuItem
                    onSelect={() => refundBilling.open(billing)}
                  >
                    <RotateCcw className="size-4" />
                    {t("billings.actions.refund")}
                  </DropdownMenuItem>
                ) : null}
                {canCancel ? (
                  <DropdownMenuItem
                    onSelect={() => cancelBilling.open(billing)}
                  >
                    <Ban className="size-4" />
                    {t("billings.actions.cancel")}
                  </DropdownMenuItem>
                ) : null}
                {canFail ? (
                  <DropdownMenuItem onSelect={() => markFailed.open(billing)}>
                    <XCircle className="size-4" />
                    {t("billings.actions.fail")}
                  </DropdownMenuItem>
                ) : null}

                {deleteBilling.allowed && deleteBilling.kind === "mutation" && !submitted ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={deleteBilling.isPending}
                      onSelect={() =>
                        void deleteBilling
                          .run({ id: billing.id })
                          .catch(() => {})
                      }
                    >
                      <Trash2 className="size-4" />
                      {t("common.actions.delete")}
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </li>
  );
}

function Meta({
  icon,
  className,
  children,
}: {
  icon: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {icon}
      {children}
    </span>
  );
}

function Amount({
  label,
  value,
  strong,
  className,
}: {
  label: string;
  value: ReactNode;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "truncate text-sm tabular-nums",
          strong && "font-semibold",
          className,
        )}
      >
        {value}
      </dd>
    </div>
  );
}
