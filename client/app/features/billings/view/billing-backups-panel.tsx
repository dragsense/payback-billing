import { Download, Trash2 } from "lucide-react";
import {
  EBillingBackupStatus,
  billingBackupListQuerySchema,
  type IBillingBackup,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { ListFilters } from "~/components/form-ui";
import { DataTable, type TableColumnDef } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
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
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const create = useOp(store, "createBillingBackup");
  const remove = useOp(store, "deleteBillingBackup");
  /** Set on detail pages — the backup is then taken for that recipient only. */
  const userId = typeof params.userId === "string" ? params.userId : "";
  const companyId =
    typeof params.companyId === "string" ? params.companyId : "";

  const page = data as IPaginatedResponse<IBillingBackup> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("billings.backups.title")
        : null;

  const columns = useMemo<TableColumnDef<IBillingBackup>[]>(() => {
    const dateRange = (from?: string, to?: string) =>
      [from ? formatDate(from) : "…", to ? formatDate(to) : "…"].join(" – ");

    return [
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
        id: "filters",
        header: t("billings.backups.filtersColumn"),
        cell: ({ row }) => {
          const f = row.original.filters ?? {};
          const chips = [
            f.status,
            f.type,
            f.billingCurrency,
            f.issueDateFrom || f.issueDateTo
              ? `${t("billings.backups.filters.issueDate")}: ${dateRange(f.issueDateFrom, f.issueDateTo)}`
              : null,
            f.dueDateFrom || f.dueDateTo
              ? `${t("billings.backups.filters.dueDate")}: ${dateRange(f.dueDateFrom, f.dueDateTo)}`
              : null,
          ].filter(Boolean) as string[];
          return chips.length ? (
            <div className="flex max-w-80 flex-wrap gap-1">
              {chips.map((chip) => (
                <Badge key={chip} variant="secondary" className="font-normal">
                  {chip.replaceAll("_", " ")}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-muted-foreground">
              {t("billings.backups.filters.allBillings")}
            </span>
          );
        },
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
            {/* Only a finished backup has a file — one still pending or
                processing (or failed, or empty) has nothing to download. */}
            {row.original.status === EBillingBackupStatus.COMPLETED &&
            row.original.filePath ? (
              <Button type="button" variant="outline" size="sm" asChild>
                <a href={billingDownloadUrls.backup(row.original.id)}>
                  <Download className="size-3.5" />
                  {t("billings.backups.download")}
                </a>
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" disabled>
                <Download className="size-3.5" />
                {t("billings.backups.download")}
              </Button>
            )}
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
    ];
  }, [t, formatDate, remove]);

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
            onClick={() =>
              create.open({
                ...(companyId ? { companyId } : {}),
                ...(userId ? { userId } : {}),
              })
            }
          >
            {t("billings.backups.create")}
          </Button>
        ) : null}
      </div>

      <ListFilters
        schema={billingBackupListQuerySchema}
        params={params}
        setParams={setParams}
        showTrashToggle={false}
        names={["search", "status"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("billings.backups.searchPlaceholder"),
          },
          status: { label: t("common.fields.status") },
        }}
      />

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
