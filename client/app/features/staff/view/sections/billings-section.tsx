import type { IBilling } from "@payback-billing/contracts";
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

/**
 * Billings this staff member recorded a payment for — `listBillingsForStaff`
 * in `ops/detail-core.ts` (`collectedByUserId`), an independent op rather
 * than a field bundled onto the staff entity.
 */
export function BillingsSection({ billings }: { billings: IBilling[] }) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  return (
    <section id="billings" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("staff.detail.billings")}
      </h2>
      {billings.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("staff.detail.noBillings")}
        </p>
      ) : (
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
              {billings.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell>{row.paidAmount ?? row.amount}</TableCell>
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
      )}
    </section>
  );
}
