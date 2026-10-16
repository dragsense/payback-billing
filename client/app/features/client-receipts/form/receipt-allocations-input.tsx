import { useEffect, useRef, useState } from "react";
import { XIcon } from "lucide-react";
import type {
  IOutstandingBilling,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { OUTSTANDING_BILLINGS_PAGE_OP } from "~/features/sales-documents/ops/bundles";
import { salesInvoicesService } from "~/features/sales-documents/api";
import { useDateFormat } from "~/features/settings";
import { useDebouncedValue, useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/** Amount typed against each invoice, by invoice id. Blank is "nothing". */
export type AllocationDrafts = Record<string, string>;

/** The most invoices one receipt can be set against. */
export const MAX_ALLOCATED_INVOICES = 500;

/**
 * What the picker knows of an invoice. The balance and due date are missing for
 * one carried over from a saved receipt until its page has been seen.
 */
export type InvoiceInfo = Pick<IOutstandingBilling, "id" | "invoiceRef" | "title"> &
  Partial<Pick<IOutstandingBilling, "dueDate" | "outstandingAmount">>;

export const toAllocationsPayload = (drafts: AllocationDrafts) =>
  Object.entries(drafts)
    .filter(([, amount]) => Number(amount) > 0)
    .map(([billingId, amount]) => ({ billingId, amount: Number(amount) }));

export const allocatedTotal = (drafts: AllocationDrafts) =>
  Object.values(drafts).reduce((sum, amount) => sum + (Number(amount) || 0), 0);

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * The client's unpaid invoices, ten at a time with a search box, each with a
 * box for how much of this receipt goes against it. An invoice that has an
 * amount typed is also listed in the "selected" column, so what was entered is
 * never lost to a new search or page — and it shows the same amount if it comes
 * up again in the list. Whatever is left unallocated stays on the receipt as an
 * advance.
 */
export function ReceiptAllocationsInput({
  store,
  companyId,
  currency,
  available,
  drafts,
  seed,
  onChange,
  onClientChange,
  onRemoveAdvance,
}: {
  store: OpsStore;
  companyId: string;
  /** The receipt's currency — it settles invoices in the same one. */
  currency: string;
  /** What there is to allocate: the amount received plus the tax withheld. */
  available: number;
  drafts: AllocationDrafts;
  /** Invoices already on a saved receipt, so the selected column can name them. */
  seed?: InvoiceInfo[];
  onChange: (drafts: AllocationDrafts) => void;
  /** Another client or currency was chosen: those invoices are not this receipt's. */
  onClientChange: () => void;
  /**
   * Bring the receipt down to what is allocated, so nothing is left as an
   * advance. Called with the allocated total.
   */
  onRemoveAdvance?: (allocated: number) => void;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const op = useMaybeOp(store, OUTSTANDING_BILLINGS_PAGE_OP);
  const scope = `${companyId}:${currency}`;
  const previous = useRef(scope);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [known, setKnown] = useState<Record<string, InvoiceInfo>>({});
  const [capped, setCapped] = useState(false);
  const query = useDebouncedValue(search.trim(), 300);

  // A new search starts again from the first page.
  useEffect(() => setPage(1), [query]);

  useEffect(() => {
    if (previous.current !== scope && !previous.current.startsWith(":")) {
      onClientChange();
      setKnown({});
      setSearch("");
      setCapped(false);
    }
    previous.current = scope;
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  useEffect(() => {
    if (op?.kind === "query") {
      op.setParams({ companyId, currency, page, search: query });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, currency, page, query]);

  const result =
    op?.kind === "query"
      ? (op.data as IPaginatedResponse<IOutstandingBilling> | undefined)
      : undefined;
  const rows = companyId ? (result?.data ?? []) : [];

  // Remember every invoice seen — the selected column names them later, and a
  // fresh balance replaces a stale one.
  useEffect(() => {
    if (!result?.data.length) return;
    setKnown((prior) => ({
      ...prior,
      ...Object.fromEntries(result.data.map((row) => [row.id, row])),
    }));
  }, [result]);
  useEffect(() => {
    if (!seed?.length) return;
    setKnown((prior) => ({
      ...Object.fromEntries(seed.map((row) => [row.id, row])),
      ...prior,
    }));
  }, [seed]);

  if (op?.kind !== "query" || !op.allowed) return null;

  const selectedIds = Object.keys(drafts);
  const allocated = round2(allocatedTotal(drafts));
  const advance = round2(available - allocated);
  const amount = (value: number) => <Money value={value} currency={currency} />;

  /** Typing sets the amount; clearing the box takes the invoice back out. */
  const setAmount = (id: string, value: string) => {
    if (value === "") {
      const { [id]: _removed, ...rest } = drafts;
      onChange(rest);
      setCapped(false);
      return;
    }
    if (!(id in drafts) && selectedIds.length >= MAX_ALLOCATED_INVOICES) {
      setCapped(true);
      return;
    }
    onChange({ ...drafts, [id]: value });
  };

  /** Oldest first, each in full, until the money runs out. */
  const autoAllocate = async () => {
    const invoices = await salesInvoicesService.outstanding({
      companyId,
      currency: currency || undefined,
    });
    let remaining = round2(available);
    const next: AllocationDrafts = {};
    for (const invoice of invoices) {
      if (remaining <= 0 || Object.keys(next).length >= MAX_ALLOCATED_INVOICES) {
        break;
      }
      const take = Math.min(remaining, invoice.outstandingAmount);
      next[invoice.id] = String(round2(take));
      remaining = round2(remaining - take);
    }
    setKnown((prior) => ({
      ...prior,
      ...Object.fromEntries(invoices.map((row) => [row.id, row])),
    }));
    setCapped(false);
    onChange(next);
  };

  const amountInput = (id: string, outstanding?: number) => {
    const typed = Number(drafts[id] || 0);
    return (
      <Input
        type="number"
        min="0"
        step="0.01"
        className="w-32 text-right tabular-nums"
        aria-label={t("clientReceipts.allocations.amount")}
        aria-invalid={outstanding !== undefined && typed > outstanding}
        placeholder="0.00"
        value={drafts[id] ?? ""}
        onChange={(e) => setAmount(id, e.target.value)}
      />
    );
  };

  const invoiceLabel = (invoice: InvoiceInfo) =>
    `${invoice.invoiceRef ?? invoice.title}${
      invoice.invoiceRef ? ` · ${invoice.title}` : ""
    }`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t("clientReceipts.allocations.hint")}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={available <= 0 || !companyId}
            onClick={() => void autoAllocate()}
          >
            {t("clientReceipts.allocations.auto")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={selectedIds.length === 0}
            onClick={() => {
              setCapped(false);
              onChange({});
            }}
          >
            {t("common.actions.clear")}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Left: the client's unpaid invoices, one page at a time. */}
        <section className="min-w-0 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {t("clientReceipts.allocations.listTitle")}
            </h3>
            {companyId ? (
              <span className="text-xs text-muted-foreground">
                {t("clientReceipts.allocations.total", {
                  total: result?.total ?? 0,
                })}
              </span>
            ) : null}
          </div>
          <Input
            type="search"
            value={search}
            disabled={!companyId}
            placeholder={t("clientReceipts.allocations.search")}
            aria-label={t("clientReceipts.allocations.search")}
            onChange={(e) => setSearch(e.target.value)}
          />
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
              {!companyId
                ? t("clientReceipts.allocations.chooseClient")
                : op.isPending
                  ? t("common.status.loading")
                  : query
                    ? t("clientReceipts.allocations.noMatch")
                    : t("clientReceipts.allocations.none")}
            </p>
          ) : (
            <div className="divide-y divide-border/70 rounded-xl border border-border/70">
              {rows.map((invoice) => (
                <div
                  key={invoice.id}
                  className={`flex items-center gap-3 px-4 py-2.5 ${
                    invoice.id in drafts ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {invoiceLabel(invoice)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t("clientReceipts.allocations.due")}{" "}
                      {formatDate(invoice.dueDate)} ·{" "}
                      {t("clientReceipts.allocations.outstanding")}{" "}
                      {amount(invoice.outstandingAmount)}
                    </p>
                  </div>
                  {amountInput(invoice.id, invoice.outstandingAmount)}
                </div>
              ))}
            </div>
          )}
          {result && result.lastPage > 1 ? (
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!result.hasPrevPage}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                {t("common.actions.previous")}
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {t("common.pagination.page", {
                  page: result.page,
                  last: result.lastPage,
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!result.hasNextPage}
                onClick={() => setPage((value) => value + 1)}
              >
                {t("common.actions.next")}
              </Button>
            </div>
          ) : null}
        </section>

        {/* Right: everything with an amount typed, whichever page it is on. */}
        <section className="min-w-0 space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {t("clientReceipts.allocations.selectedTitle")}
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {selectedIds.length} / {MAX_ALLOCATED_INVOICES}
            </span>
          </div>
          {selectedIds.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-center text-sm text-muted-foreground">
              {t("clientReceipts.allocations.selectedEmpty")}
            </p>
          ) : (
            <div className="max-h-96 divide-y divide-border/70 overflow-y-auto rounded-xl border border-border/70">
              {selectedIds.map((id) => {
                const invoice = known[id];
                return (
                  <div key={id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {invoice ? invoiceLabel(invoice) : id.slice(0, 8)}
                      </p>
                      {invoice?.outstandingAmount !== undefined ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {t("clientReceipts.allocations.outstanding")}{" "}
                          {amount(invoice.outstandingAmount)}
                        </p>
                      ) : null}
                    </div>
                    {amountInput(id, invoice?.outstandingAmount)}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("clientReceipts.allocations.remove")}
                      onClick={() => setAmount(id, "")}
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          {capped ? (
            <p className="text-xs text-destructive">
              {t("clientReceipts.allocations.limit", {
                max: MAX_ALLOCATED_INVOICES,
              })}
            </p>
          ) : null}
        </section>
      </div>

      <dl className="ml-auto grid max-w-xs gap-1 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">
            {t("clientReceipts.allocations.available")}
          </dt>
          <dd className="tabular-nums">{amount(available)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">
            {t("clientReceipts.allocations.allocated")}
          </dt>
          <dd className="tabular-nums">{amount(allocated)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 border-t pt-1 font-semibold">
          <dt>{t("clientReceipts.allocations.advance")}</dt>
          <dd
            className={
              advance < 0 ? "text-destructive tabular-nums" : "tabular-nums"
            }
          >
            {amount(advance)}
          </dd>
        </div>
        {onRemoveAdvance && advance > 0 && allocated > 0 ? (
          <div className="flex justify-end">
            <button
              type="button"
              className="text-xs font-medium text-primary underline-offset-2 hover:underline"
              onClick={() => onRemoveAdvance(allocated)}
            >
              {t("clientReceipts.allocations.removeAdvance")}
            </button>
          </div>
        ) : null}
      </dl>
      {advance < 0 ? (
        <p className="text-right text-xs text-destructive">
          {t("clientReceipts.allocations.overAllocated")}
        </p>
      ) : null}
    </div>
  );
}
