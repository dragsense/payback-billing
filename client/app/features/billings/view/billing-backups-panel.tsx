import { Download, Trash2 } from "lucide-react";
import type { IBillingBackup, IPaginatedResponse } from "@payback-billing/contracts";
import { useMemo } from "react";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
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

  const columns = useMemo<TableColumnDef<IBillingBackup>[]>(
    () => [
      {
        accessorKey: "fileName",
        header: t("billings.backups.fileName"),
        meta: { className: "font-medium" },
      },
      {
        accessorKey: "status",
        header: t("common.fields.status"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "size",
        header: t("billings.backups.size"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatFileSize(row.original.fileSize),
      },
      {
        id: "created",
        header: t("billings.backups.created"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" asChild>
              <a href={billingDownloadUrls.backup(row.original.id)}>
                <Download className="size-3.5" />
                {t("billings.backups.download")}
              </a>
            </Button>
            {/* Narrowed here, not at the guard below — the guard runs after
                this memo is built, so `remove` is still a bare OpView inside. */}
            {remove.kind === "mutation" && remove.allowed ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={remove.isPending}
                onClick={() =>
                  void remove.run({ id: row.original.id }).catch(() => {})
                }
              >
                <Trash2 className="size-3.5" />
                {t("common.actions.delete")}
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [t, formatDate, remove],
  );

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

      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("billings.backups.empty")}
      />
    </section>
  );
}
