import { Trash2 } from "lucide-react";
import type { IApiKey } from "@payback-billing/contracts";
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

export function ApiKeysSection({
  apiKeys,
  revokeApiKey,
}: {
  apiKeys: IApiKey[];
  revokeApiKey: Extract<OpView, { kind: "mutation" }>;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();

  return (
    <section id="apiKeys" className="scroll-mt-20 space-y-2">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        {t("businesses.detail.apiKeys")}
      </h2>
      {apiKeys.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("businesses.detail.noApiKeys")}
        </p>
      ) : (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.fields.name")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {apiKeys.map((row) => {
                const revoked = Boolean(row.revokedAt);
                const expired =
                  !revoked &&
                  row.expiresAt != null &&
                  new Date(row.expiresAt).getTime() <= Date.now();
                return (
                  <TableRow key={row.id}>
                    <TableCell className="min-w-0">
                      <p className="truncate font-medium">{row.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.keyPrefix}
                        {row.expiresAt
                          ? ` · ${t("apiKeys.list.expiresOn", {
                              date: formatDate(row.expiresAt),
                            })}`
                          : ` · ${t("apiKeys.list.neverExpires")}`}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {revoked
                        ? t("apiKeys.list.revoked")
                        : expired
                          ? t("apiKeys.list.expired")
                          : t("common.status.active")}
                    </TableCell>
                    <TableCell className="text-right">
                      {!revoked && revokeApiKey.allowed ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t("apiKeys.list.revoke")}
                          onClick={() => revokeApiKey.run({ id: row.id })}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
