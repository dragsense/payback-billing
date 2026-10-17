import { useState } from "react";
import type { IClientReceiptCollectedSummary } from "@payback-billing/contracts";
import { DetailStat, Money } from "~/components/layout-ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { formatMoney } from "~/features/billings/format";
import { useI18n } from "~/hooks";

/**
 * `GET /client-receipts/collected/user/:userId` — `getClientReceiptsCollected`
 * in client-receipts `ops/core.ts`, an independent op (not bundled onto the staff
 * entity), same convention as `BillingsSection` below it.
 *
 * One currency at a time, picked from those they collected in — amounts in
 * different currencies are never shown side by side as if they added up.
 */
export function CollectedSection({
  summary,
  isPending,
  defaultCurrency,
}: {
  summary: IClientReceiptCollectedSummary | null | undefined;
  isPending: boolean;
  /** Shown first when they collected in it — the staff member's own currency. */
  defaultCurrency?: string;
}) {
  const { t, intlLocale } = useI18n();
  const totals = summary?.collectedByCurrency ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const row =
    totals.find((total) => total.currency === picked) ??
    totals.find((total) => total.currency === defaultCurrency) ??
    totals[0];

  return (
    <section id="collected" className="scroll-mt-20 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("staff.detail.collected")}
        </h2>
        {row ? (
          <Select value={row.currency} onValueChange={setPicked}>
            <SelectTrigger
              className="h-8 w-24"
              aria-label={t("common.fields.currency")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {totals.map((total) => (
                <SelectItem key={total.currency} value={total.currency}>
                  {total.currency}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
      </div>
      {isPending ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.collected.loading")}
        </p>
      ) : !row ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.collected.empty")}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <DetailStat
            label={row.currency}
            value={<Money value={row.totalCollected} currency={row.currency} />}
            hint={t("billings.collected.payments", { count: row.totalCount })}
          />
        </div>
      )}
    </section>
  );
}
