import type { ICashBook } from "@payback-billing/contracts";
import { Money } from "~/components/layout-ui";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { QueryOpComponentProps } from "~/ops";

function isBook(value: unknown): value is ICashBook {
  return Boolean(
    value && typeof value === "object" && "entries" in value && "account" in value,
  );
}

/**
 * One account's book: an opening balance, then each receipt (money in) and
 * supplier payment (money out) with the balance after it. Opened with the
 * account; the two dates narrow it, and everything before the first folds
 * into the opening balance.
 */
export function CashBookModal({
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

  if (!isOpen) return null;

  const opened = payload as { id?: string; name?: string } | null;
  const id = typeof params.id === "string" ? params.id : "";
  // Only the book of the account that is open — not the last one viewed.
  const book = isBook(data) && data.account.id === id ? data : null;
  const currency = book?.account.currency;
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
      title={t("cashAccounts.book.title", {
        name: book?.account.name ?? opened?.name ?? "",
      })}
      description={t("cashAccounts.book.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("cashAccounts.book.loadFailed")
          : null
      }
      footer={
        <Button type="button" variant="outline" onClick={close}>
          {t("common.actions.close")}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid max-w-md gap-3 sm:grid-cols-2">
          {dateInput("from", t("common.fields.from"))}
          {dateInput("to", t("common.fields.to"))}
        </div>

        {book ? (
          <div className="max-h-[60vh] overflow-auto rounded-xl border border-border/70">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-3 py-2 text-start font-medium">
                    {t("cashAccounts.book.date")}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t("cashAccounts.book.document")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("cashAccounts.book.moneyIn")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("cashAccounts.book.moneyOut")}
                  </th>
                  <th className="px-3 py-2 text-end font-medium">
                    {t("cashAccounts.book.balance")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                <tr>
                  <td className="px-3 py-2 text-muted-foreground" colSpan={4}>
                    {t("cashAccounts.book.opening")}
                  </td>
                  <td className="px-3 py-2 text-end font-medium tabular-nums">
                    <Money value={book.openingBalance} currency={currency} />
                  </td>
                </tr>
                {book.entries.map((entry) => (
                  <tr key={`${entry.type}-${entry.referenceId}`}>
                    <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                      {formatDate(entry.date)}
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-medium">
                        {t(`cashAccounts.book.types.${entry.type}`)} ·{" "}
                        {entry.documentNo}
                      </p>
                      {entry.party || entry.detail ? (
                        <p className="text-xs text-muted-foreground">
                          {[entry.party, entry.detail].filter(Boolean).join(" · ")}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {amount(entry.moneyIn)}
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums">
                      {amount(entry.moneyOut)}
                    </td>
                    <td className="px-3 py-2 text-end font-medium tabular-nums">
                      <Money value={entry.balance} currency={currency} />
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/40 font-semibold">
                  <td className="px-3 py-2" colSpan={2}>
                    {t("cashAccounts.book.closing")}
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    <Money value={book.totalIn} currency={currency} />
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    <Money value={book.totalOut} currency={currency} />
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    <Money value={book.closingBalance} currency={currency} />
                  </td>
                </tr>
              </tbody>
            </table>
            {book.entries.length === 0 ? (
              <p className="border-t px-3 py-4 text-center text-sm text-muted-foreground">
                {t("cashAccounts.book.empty")}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isPending ? t("common.status.loading") : t("cashAccounts.book.empty")}
          </p>
        )}
      </div>
    </Modal>
  );
}
