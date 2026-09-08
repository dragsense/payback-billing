import type { IBillingLineItem } from "@payback-billing/contracts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { useI18n } from "~/hooks";
import { formatMoney } from "../../format";

export function LineItemsSection({
  lineItems,
  currency,
  locale,
}: {
  lineItems: IBillingLineItem[];
  currency: string | null | undefined;
  locale: string;
}) {
  const { t } = useI18n();

  return (
    <section id="lineItems" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("billings.detail.lineItems")}
      </h2>
      {lineItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.detail.noLineItems")}
        </p>
      ) : (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.description")}</TableHead>
                <TableHead>{t("billings.fields.quantity")}</TableHead>
                <TableHead>{t("billings.fields.unitPrice")}</TableHead>
                <TableHead>{t("billings.fields.taxAuthority")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.amount")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="min-w-0">
                    <p className="truncate font-medium">{item.description}</p>
                    {item.notes ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {item.notes}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.quantity}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMoney(Number(item.unitPrice), currency, locale)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.taxAuthority}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatMoney(
                      Number(item.quantity) * Number(item.unitPrice),
                      currency,
                      locale,
                    )}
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
