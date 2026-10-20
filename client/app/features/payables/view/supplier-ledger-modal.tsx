import type { ISupplierLedger } from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useDateFormat } from "~/features/settings";
import { useRef } from "react";
import { Printer } from "lucide-react";
import { useI18n } from "~/hooks";
import { printElement } from "~/lib/print-element";
import type { QueryOpComponentProps } from "~/ops";

function isLedger(value: unknown): value is ISupplierLedger {
  return Boolean(
    value && typeof value === "object" && "entries" in value && "supplier" in value,
  );
}

/**
 * One supplier's ledger: an opening balance, then each invoice (owed) and
 * payment (settled) with the balance after it. Opened with the supplier; the
 * two dates narrow it, and everything before the first folds into the opening
 * balance.
 */
export function SupplierLedgerModal({
  data,
  isOpen,
  isPending,
  isError,
  error,
  close,
  payload,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const opened = payload as { id?: string; name?: string } | null;
  const supplierId = typeof params.supplierId === "string" ? params.supplierId : "";
  // Only the ledger of the supplier that is open — not the last one viewed.
  const ledger = isLedger(data) && data.supplier.id === supplierId ? data : null;
  const currency = ledger?.currency;
  const amount = (value: number) =>
    value === 0 ? (
      <span className="text-muted-foreground">{t("common.status.dash")}</span>
    ) : (
      <Money value={value} currency={currency} />
    );
  const dateInput = (key: "from" | "to", label: string) => (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type="date"
        value={typeof params[key] === "string" ? (params[key] as string) : ""}
        onChange={(e) => setParams({ ...params, [key]: e.target.value })}
      />
    </div>
  );

  return (
    <Modal
      open={isOpen}
      title={t("payables.ledger.title", {
        name: ledger?.supplier.name ?? opened?.name ?? "",
      })}
      description={t("payables.ledger.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("payables.ledger.loadFailed")
          : null
      }
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={!ledger}
            onClick={() => {
              if (!printRef.current || !ledger) return;
              printElement(
                printRef.current,
                t("payables.ledger.title", { name: ledger.supplier.name }),
              );
            }}
          >
            <Printer className="size-4" />
            {t("common.actions.print")}
          </Button>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.close")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid max-w-md flex-1 gap-3 sm:grid-cols-2">
            {dateInput("from", t("common.fields.from"))}
            {dateInput("to", t("common.fields.to"))}
          </div>
          {/* A supplier traded with in several currencies has a ledger in each. */}
          {ledger && ledger.currencies.length > 1 ? (
            <div className="flex flex-wrap gap-1">
              {ledger.currencies.map((code) => (
                <Button
                  key={code}
                  type="button"
                  size="sm"
                  variant={code === ledger.currency ? "default" : "outline"}
                  onClick={() => setParams({ ...params, currency: code })}
                >
                  {code}
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        {ledger ? (
          <div
            ref={printRef}
            className="overflow-x-auto rounded-xl border border-border/70"
          >
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-3 py-2 text-start font-medium">
                    {t("payables.ledger.date")}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t("payables.ledger.document")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("payables.ledger.debit")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("payables.ledger.credit")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("payables.ledger.balance")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                <tr>
                  <td className="px-3 py-2 text-muted-foreground" colSpan={4}>
                    {t("payables.ledger.opening")}
                  </td>
                  <td className="px-3 py-2 text-end font-medium tabular-nums">
                    <Money value={ledger.openingBalance} currency={currency} />
                  </td>
                </tr>
                {ledger.entries.map((entry, index) => (
                  <tr key={`${entry.referenceId}-${index}`}>
                    <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                      {formatDate(entry.date)}
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-medium">
                        {t(`payables.ledger.types.${entry.type}`)}
                        {entry.documentNo ? ` · ${entry.documentNo}` : ""}
                      </p>
                      {entry.detail ? (
                        <p className="text-xs text-muted-foreground">
                          {entry.detail}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {amount(entry.debit)}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {amount(entry.credit)}
                    </td>
                    <td className="px-3 py-2 text-end font-medium tabular-nums">
                      <Money value={entry.balance} currency={currency} />
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/40 font-semibold">
                  <td className="px-3 py-2" colSpan={2}>
                    {t("payables.ledger.closing")}
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    <Money value={ledger.totalDebit} currency={currency} />
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    <Money value={ledger.totalCredit} currency={currency} />
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    <Money value={ledger.closingBalance} currency={currency} />
                  </td>
                </tr>
              </tbody>
            </table>
            {ledger.entries.length === 0 ? (
              <p className="border-t px-3 py-4 text-center text-sm text-muted-foreground">
                {t("payables.ledger.empty")}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending ? t("common.status.loading") : t("payables.ledger.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
