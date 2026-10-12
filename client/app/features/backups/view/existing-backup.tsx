import {
  BACKUP_RETENTION_DAYS,
  EBackupStatus,
  type IBackup,
} from "@payback-billing/contracts";
import { Download } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";

/**
 * The rules every backup follows, and — when the business already holds one
 * of this kind — that backup: ready to download, still being prepared, or
 * failed. Shown at the top of every backup dialog.
 */
export function ExistingBackup({
  backup,
  onDownload,
}: {
  backup: IBackup | null;
  /** Downloads the ready backup and closes the dialog. */
  onDownload: (downloadPath: string) => void;
}) {
  const { t } = useI18n();
  const { formatDateTime } = useDateFormat();

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        {t("backups.rules", { days: BACKUP_RETENTION_DAYS })}
      </p>

      {backup ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/30 p-3 text-sm">
          <div className="grid gap-0.5">
            <span className="font-medium">
              {backup.status === EBackupStatus.COMPLETED
                ? t("backups.existing.ready", { count: backup.rowCount })
                : backup.status === EBackupStatus.FAILED
                  ? t("backups.existing.failed")
                  : t("backups.existing.preparing")}
            </span>
            <span className="text-xs text-muted-foreground">
              {backup.status === EBackupStatus.FAILED
                ? backup.message
                : t("backups.existing.dates", {
                    created: formatDateTime(backup.createdAt),
                    expires: formatDateTime(backup.expiresAt),
                  })}
            </span>
          </div>
          {backup.downloadPath ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onDownload(backup.downloadPath as string)}
            >
              <Download className="size-3.5" />
              {t("backups.existing.download")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
