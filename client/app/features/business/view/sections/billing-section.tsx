import { DetailStat } from "~/components/layout-ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { IBusinessBillingSummary } from "../types";

/**
 * Reads `GET /businesses/:id/billing-summary` (see `getBusinessBillingSummary`
 * in `ops/detail-core.ts`) — an independent op, not a field bundled onto the
 * business entity.
 */
export function BillingSection({
  summary,
}: {
  summary: IBusinessBillingSummary | null | undefined;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  return (
    <section id="billing" className="scroll-mt-20 space-y-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.billing")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <DetailStat
          label={t("businesses.detail.currentPlan")}
          value={
            summary?.subscription?.planTitle ??
            t("businesses.detail.noActivePlan")
          }
          hint={summary?.subscription?.price ?? undefined}
        />
        <DetailStat
          label={t("businesses.detail.accessUntilLabel")}
          value={
            summary?.subscription?.accessUntil
              ? formatDate(summary.subscription.accessUntil)
              : t("common.status.dash")
          }
        />
        <DetailStat
          label={t("businesses.detail.outstandingBalance")}
          value={summary?.outstandingBalance ?? 0}
        />
      </div>

      {summary?.recentBillings?.length ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.title")}</TableHead>
                <TableHead>{t("common.fields.amount")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead>{t("common.fields.dueDate")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.recentBillings.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell>{row.amount}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.status}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(row.dueDate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("businesses.detail.noBillings")}
        </p>
      )}
    </section>
  );
}
