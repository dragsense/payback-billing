import type { EDataImportType, IDataImport } from "@payback-billing/contracts";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { dataImportsService } from "../api";
import { isImportFinished } from "../lib/file";
import { dataImportKeys } from "../query-keys";
import { ImportProgress, ImportStatusBadge } from "./import-progress";

/**
 * The last few imports of one kind, each opening to its counts and the rows
 * that failed. Imports are kept for a day, then cleaned up with their files —
 * so this is a look at what just ran, not a history.
 */
export function RecentImports({
  type,
  enabled,
}: {
  type: EDataImportType;
  enabled: boolean;
}) {
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();
  const [openId, setOpenId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const query = useApiQueryKeyed(
    dataImportKeys.recent(type),
    () => dataImportsService.list(type),
    {
      enabled,
      // Keep watching while anything is still running.
      refetchInterval: (state) =>
        state.state.data?.data.some((item) => !isImportFinished(item.status))
          ? 3000
          : false,
    },
  );
  const items: IDataImport[] = query.data?.data ?? [];
  if (!items.length) return null;

  const cancel = async (id: string) => {
    setCancelling(id);
    try {
      await dataImportsService.cancel(type, id);
      await query.refetch();
    } finally {
      setCancelling(null);
    }
  };

  return (
    <section className="grid gap-2">
      <div>
        <h3 className="text-sm font-medium">{t("dataImports.recent.title")}</h3>
        <p className="text-xs text-muted-foreground">
          {t("dataImports.recent.hint")}
        </p>
      </div>
      <ul className="grid gap-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg border border-border/70">
            <button
              type="button"
              className="flex w-full flex-wrap items-center justify-between gap-2 p-2 text-left text-sm"
              aria-expanded={openId === item.id}
              onClick={() => setOpenId(openId === item.id ? null : item.id)}
            >
              <span className="min-w-0 truncate">{item.fileName}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                {formatDateTime(item.createdAt)}
                <ImportStatusBadge status={item.status} />
              </span>
            </button>
            {openId === item.id ? (
              <div className="grid gap-3 border-t border-border/70 p-3">
                <ImportProgress item={item} />
                {!isImportFinished(item.status) ? (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={cancelling === item.id}
                      onClick={() => void cancel(item.id)}
                    >
                      {t("dataImports.actions.cancelImport")}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
