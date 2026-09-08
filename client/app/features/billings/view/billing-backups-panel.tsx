import { Download, Trash2 } from "lucide-react";
import type { IBillingBackup, IPaginatedResponse } from "@payback-billing/contracts";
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
import { useOp, type QueryOpComponentProps } from "~/ops";
import { billingDownloadUrls } from "../api";

function formatFileSize(size: number): string {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / 1024).toFixed(1)} KB`;
}

/**
 * Backups list for the billings page — `listBillingBackups` /
 * `createBillingBackup` / `deleteBillingBackup` in `ops/core.ts`, toggled
 * from the page header rather than always mounted (backups are an
 * occasional admin task, not part of the everyday billings list).
 */
export function BillingBackupsPanel({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const create = useOp(store, "createBillingBackup");
  const remove = useOp(store, "deleteBillingBackup");

  const page = data as IPaginatedResponse<IBillingBackup> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("billings.backups.title")
        : null;

  if (create.kind !== "mutation" || remove.kind !== "mutation") return null;

  return (
    <section className="space-y-3 rounded-xl border border-border/70 bg-muted/10 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{t("billings.backups.title")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("billings.backups.description")}
          </p>
        </div>
        {create.allowed ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={create.isPending}
            onClick={() => void create.run({}).catch(() => {})}
          >
            {create.isPending
              ? t("billings.backups.creating")
              : t("billings.backups.create")}
          </Button>
        ) : null}
      </div>

      {create.isError ? (
        <p className="text-sm text-destructive">
          {create.error instanceof Error
            ? create.error.message
            : t("billings.backups.createFailed")}
        </p>
      ) : null}

      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("billings.backups.loading")}</p>
      ) : null}
      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

      {!isPending && !errorMessage && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("billings.backups.empty")}</p>
      ) : rows.length > 0 ? (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("billings.backups.fileName")}</TableHead>
                <TableHead>{t("common.fields.status")}</TableHead>
                <TableHead>{t("billings.backups.size")}</TableHead>
                <TableHead>{t("billings.backups.created")}</TableHead>
                <TableHead className="text-right">
                  {t("common.fields.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.fileName}</TableCell>
                  <TableCell className="text-muted-foreground">{row.status}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatFileSize(row.fileSize)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(row.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" asChild>
                        <a href={billingDownloadUrls.backup(row.id)}>
                          <Download className="size-3.5" />
                          {t("billings.backups.download")}
                        </a>
                      </Button>
                      {remove.allowed ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={remove.isPending}
                          onClick={() =>
                            void remove.run({ id: row.id }).catch(() => {})
                          }
                        >
                          <Trash2 className="size-3.5" />
                          {t("common.actions.delete")}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </section>
  );
}
