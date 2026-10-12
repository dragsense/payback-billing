import { EDataImportStatus, type IDataImport } from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

const STATUS_VARIANT = {
  [EDataImportStatus.UPLOADED]: "outline",
  [EDataImportStatus.PENDING]: "secondary",
  [EDataImportStatus.PROCESSING]: "default",
  [EDataImportStatus.COMPLETED]: "success",
  [EDataImportStatus.FAILED]: "destructive",
  [EDataImportStatus.CANCELLED]: "warning",
} as const;

export function ImportStatusBadge({ status }: { status: EDataImportStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {t(`dataImports.status.${status}`)}
    </Badge>
  );
}

/** How far an import has got: the bar, the counts, and the rows that failed. */
export function ImportProgress({ item }: { item: IDataImport }) {
  const { t } = useI18n();
  const percent = item.totalRows
    ? Math.min(100, Math.round((item.processedRows / item.totalRows) * 100))
    : 0;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="min-w-0 truncate font-medium">{item.fileName}</span>
        <ImportStatusBadge status={item.status} />
      </div>

      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {(
          [
            ["rows", `${item.processedRows} / ${item.totalRows}`],
            ["imported", item.successCount],
            ["skipped", item.skippedCount],
            ["failed", item.failedCount],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-lg border border-border/70 p-2">
            <dt className="text-xs text-muted-foreground">
              {t(`dataImports.progress.${key}`)}
            </dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {item.message ? (
        <p className="text-sm text-muted-foreground">{item.message}</p>
      ) : null}

      {item.errors.length ? (
        <div className="grid gap-1">
          <p className="text-sm font-medium">
            {t("dataImports.progress.problems")}
          </p>
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-border/70 text-xs">
            {item.errors.map((error, index) => (
              <li
                key={index}
                className="flex gap-2 border-b border-border/50 px-2 py-1.5 last:border-b-0"
              >
                {error.row !== null ? (
                  <span className="shrink-0 font-medium tabular-nums">
                    {t("dataImports.progress.row", { row: error.row })}
                  </span>
                ) : null}
                <span className="text-muted-foreground">{error.message}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
