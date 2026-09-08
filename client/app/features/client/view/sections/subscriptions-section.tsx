import type { IClientSubscription } from "@payback-billing/contracts";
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
import type { OpView } from "~/ops";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

export function SubscriptionsSection({
  subscriptions,
  suspend,
  expire,
  cancel,
}: {
  subscriptions: IClientSubscription[];
  suspend: MutationOp;
  expire: MutationOp;
  cancel: MutationOp;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  return (
    <section id="subscriptions" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("clients.detail.subscriptions")}
      </h2>
      {subscriptions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("clients.detail.noSubscriptions")}
        </p>
      ) : (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.title")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscriptions.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    {row.clientSubscription?.title ??
                      t("common.status.dash")}
                    {row.timezone ? ` · ${row.timezone}` : ""}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.isActive
                      ? t("clients.detail.statusActive")
                      : t("clients.detail.statusInactive")}
                    {row.accessUntil
                      ? ` · ${t("clients.detail.accessUntil", {
                          date: formatDate(row.accessUntil),
                        })}`
                      : ""}
                  </TableCell>
                  <TableCell className="text-right">
                    {row.isActive ? (
                      <div className="flex justify-end gap-2">
                        {suspend.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={suspend.isPending}
                            onClick={() => void suspend.run({ id: row.id })}
                          >
                            {t("clients.detail.suspend")}
                          </Button>
                        ) : null}
                        {expire.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={expire.isPending}
                            onClick={() => void expire.run({ id: row.id })}
                          >
                            {t("clients.detail.expire")}
                          </Button>
                        ) : null}
                        {cancel.allowed ? (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={cancel.isPending}
                            onClick={() => void cancel.run({ id: row.id })}
                          >
                            {t("clients.detail.cancel")}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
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
