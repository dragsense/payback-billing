import { Download } from "lucide-react";
import { billingDownloadUrls } from "~/features/billings";
import { DetailStat } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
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
import type { IClientBillingSummary } from "../types";

/**
 * Reads `GET /clients/:id/billing-summary` (see `getClientBillingSummary`
 * in `ops/detail-core.ts`) — an independent op, not a field bundled onto
 * the client entity. `userId` (the client's portal user) drives the
 * receivable-aging export, the only place `GET
 * /billings/user/:userId/export/receivable-aging` is user-scoped enough to
 * naturally live.
 */
export function BillingSection({
  summary,
  userId,
}: {
  summary: IClientBillingSummary | null | undefined;
  userId?: string | null;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  return (
    <section id="billing" className="scroll-mt-20 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("clients.detail.billing")}
        </h2>
        {userId ? (
          <Button type="button" size="sm" variant="outline" asChild>
            <a href={billingDownloadUrls.receivableAging(userId)}>
              <Download className="size-3.5" />
              {t("clients.detail.exportReceivableAging")}
            </a>
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <DetailStat
          label={t("clients.detail.currentPlan")}
          value={
            summary?.subscription?.planTitle ?? t("common.status.dash")
          }
          hint={summary?.subscription?.price ?? undefined}
        />
        <DetailStat
          label={t("clients.detail.accessUntilLabel")}
          value={
            summary?.subscription?.accessUntil
              ? formatDate(summary.subscription.accessUntil)
              : t("common.status.dash")
          }
        />
        <DetailStat
          label={t("clients.detail.outstandingBalance")}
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
          {t("clients.detail.noBillings")}
        </p>
      )}
    </section>
  );
}
