import { useEffect, useState } from "react";
import {
  EBillingStatus,
  EBillingType,
  EPaymentStatus,
  type IBilling,
  type IBillingReturnableLine,
  type IPaginatedResponse,
  type TCreateBillingData,
  lineAmount,
} from "@payback-billing/contracts";
import { Combobox, Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { useClientOptions } from "~/features/sales-documents/hooks/use-client-options";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

/** An invoice that no longer stands has nothing to return. */
const DEAD = [EBillingStatus.CANCELLED, EBillingStatus.REFUNDED];

/**
 * A sales return: pick the client, then the invoice the goods came from, then
 * how many of each line are coming back. It is saved as a credit note against
 * that invoice — in its currency and at its rates, so the credit is worked out
 * the way the sale was.
 */
export function SalesReturnFormModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const clients = useClientOptions(store);
  const invoicesOp = useOp(store, "listReturnInvoices");
  const linesOp = useOp(store, "getReturnableLines");

  const [companyId, setCompanyId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  /** Quantity coming back on each invoice line, by line id. */
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  /** No goods come back: a price correction or a discount. */
  const [valueOnly, setValueOnly] = useState(false);
  const [amount, setAmount] = useState("");
  const [taxable, setTaxable] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    clients.search("");
    setCompanyId("");
    setInvoiceId("");
    setQuantities({});
    setReason("");
    setValueOnly(false);
    setAmount("");
    setTaxable(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (invoicesOp.kind === "query") invoicesOp.setParams({ companyId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  useEffect(() => {
    if (linesOp.kind === "query") linesOp.setParams({ billingId: invoiceId });
    setQuantities({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  if (!isOpen) return null;

  const invoices =
    invoicesOp.kind === "query" && companyId
      ? (
          (invoicesOp.data as IPaginatedResponse<IBilling> | null | undefined)
            ?.data ?? []
        ).filter(
          // Only an invoice paid in full can be returned; one still owing is
          // reduced by editing its line items.
          (row) =>
            !DEAD.includes(row.status) &&
            row.paymentStatus === EPaymentStatus.PAID,
        )
      : [];
  const invoice = invoices.find((row) => row.id === invoiceId) ?? null;
  const lines =
    linesOp.kind === "query" && invoiceId
      ? ((linesOp.data as IBillingReturnableLine[] | undefined) ?? [])
      : [];
  const loadingLines =
    linesOp.kind === "query" && Boolean(invoiceId) && linesOp.isPending;

  const returning = lines
    .map((line) => ({ line, quantity: Number(quantities[line.id] || 0) }))
    .filter(({ quantity }) => quantity > 0);
  const tooMuch = returning.some(
    ({ line, quantity }) => quantity > line.returnableQuantity,
  );
  const subtotal = returning.reduce(
    (sum, { line, quantity }) => sum + lineAmount(quantity, line.unitPrice),
    0,
  );

  const save = async () => {
    if (!invoice) return;
    const today = new Date();
    await submit({
      title: t("salesReturns.create.defaultTitle", {
        number: invoice.invoiceRef ?? invoice.title,
      }),
      type: EBillingType.CREDIT_NOTE,
      // Why the goods came back — kept as the credit note's description.
      description: reason.trim() || null,
      companyId,
      sourceBillingId: invoice.id,
      issueDate: today,
      dueDate: today,
      billingCurrency: invoice.billingCurrency,
      conversionRate: invoice.conversionRate ?? null,
      // The sale's own rates, so the credit mirrors what was charged.
      taxRate: Number(invoice.taxRate) || 0,
      discount: invoice.discount ?? null,
      extraTax: invoice.extraTax ?? null,
      furtherTax: invoice.furtherTax ?? null,
      bedTax: invoice.bedTax ?? null,
      fedPayable: invoice.fedPayable ?? null,
      stWithheldAtSource: invoice.stWithheldAtSource ?? null,
      ...(valueOnly ? { returnsGoods: false } : {}),
      lineItems: valueOnly
        ? [
            {
              description:
                reason.trim() || t("salesReturns.create.valueOnlyDescription"),
              quantity: 1,
              unitPrice: Number(amount),
              isTaxable: taxable,
            },
          ]
        : returning.map(({ line, quantity }) => ({
            description: line.description,
            quantity,
            unitPrice: line.unitPrice,
            isTaxable: line.isTaxable,
            productId: line.productId,
            sourceLineItemId: line.id,
          })),
    } as TCreateBillingData);
    close();
  };

  return (
    <Modal
      open={isOpen}
      title={t("salesReturns.create.title")}
      description={t("salesReturns.create.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("salesReturns.create.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={
              isPending ||
              !invoice ||
              (valueOnly
                ? !(Number(amount) > 0)
                : returning.length === 0 || tooMuch)
            }
            onClick={() => void save().catch(() => {})}
          >
            {isPending
              ? t("salesReturns.create.submitting")
              : t("salesReturns.create.submit")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              {t("salesDocuments.client")}
            </Label>
            <Combobox
              options={clients.options}
              value={companyId}
              onChange={(value) => {
                setCompanyId(value);
                setInvoiceId("");
              }}
              onSearchChange={clients.search}
              placeholder={t("salesDocuments.clientPlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              {t("salesReturns.fields.invoice")}
            </Label>
            <Combobox
              options={invoices.map((row) => ({
                value: row.id,
                label: row.invoiceRef ?? row.title,
                description: row.invoiceRef ? row.title : undefined,
              }))}
              value={invoiceId}
              onChange={setInvoiceId}
              // A client may have more invoices than one page of options.
              onSearchChange={(search) => {
                if (invoicesOp.kind === "query") {
                  invoicesOp.setParams({ companyId, search });
                }
              }}
              placeholder={
                companyId
                  ? t("salesReturns.fields.invoicePlaceholder")
                  : t("salesReturns.create.chooseClient")
              }
            />
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-border/70 p-3">
          <Switch
            id="sales-return-value-only"
            checked={valueOnly}
            onCheckedChange={setValueOnly}
          />
          <div className="space-y-0.5">
            <label
              htmlFor="sales-return-value-only"
              className="cursor-pointer text-sm font-medium select-none"
            >
              {t("salesReturns.create.valueOnly")}
            </label>
            <p className="text-xs text-muted-foreground">
              {t("salesReturns.create.valueOnlyHint")}
            </p>
          </div>
        </div>

        {valueOnly ? (
          invoiceId ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t("salesReturns.create.amount")}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="flex items-end gap-3 pb-1">
                <Switch
                  id="sales-return-taxable"
                  checked={taxable}
                  onCheckedChange={setTaxable}
                />
                <label
                  htmlFor="sales-return-taxable"
                  className="cursor-pointer text-sm select-none"
                >
                  {t("salesReturns.create.taxable")}
                </label>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
              {t("salesReturns.create.chooseInvoice")}
            </p>
          )
        ) : !invoiceId ? (
          <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
            {t("salesReturns.create.chooseInvoice")}
          </p>
        ) : loadingLines ? (
          <p className="text-sm text-muted-foreground">
            {t("common.status.loading")}
          </p>
        ) : lines.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
            {t("salesReturns.create.noLines")}
          </p>
        ) : (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70">
            {lines.map((line) => {
              const typed = Number(quantities[line.id] || 0);
              return (
                <div key={line.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {line.description}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t("salesReturns.create.lineHint", {
                        sold: line.soldQuantity,
                        left: line.returnableQuantity,
                      })}{" "}
                      ·{" "}
                      <Money
                        value={line.unitPrice}
                        currency={invoice?.billingCurrency}
                      />
                    </p>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    max={line.returnableQuantity}
                    className="w-28 text-right tabular-nums"
                    aria-label={t("salesReturns.fields.returning")}
                    aria-invalid={typed > line.returnableQuantity}
                    disabled={line.returnableQuantity <= 0}
                    placeholder="0"
                    value={quantities[line.id] ?? ""}
                    onChange={(e) =>
                      setQuantities({ ...quantities, [line.id]: e.target.value })
                    }
                  />
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            {t("salesDocuments.reason")}
          </Label>
          <Input
            value={reason}
            maxLength={500}
            placeholder={t("salesReturns.fields.reasonPlaceholder")}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        {!valueOnly && returning.length > 0 ? (
          <p className="text-right text-sm text-muted-foreground">
            {t("salesReturns.create.subtotal")}{" "}
            <span className="font-semibold text-foreground tabular-nums">
              <Money value={subtotal} currency={invoice?.billingCurrency} />
            </span>
          </p>
        ) : null}
        {!valueOnly && tooMuch ? (
          <p className="text-right text-xs text-destructive">
            {t("salesReturns.create.tooMuch")}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
