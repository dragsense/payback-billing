import {
  BACKUP_RETENTION_DAYS,
  type EBackupType,
  type TRequestBackupResponse,
} from "@payback-billing/contracts";
import { notify } from "~/components/layout-ui/toast";
import { useApiQueryKeyed, useI18n } from "~/hooks";
import { backupDownloadUrl, backupsService } from "../api";

export const backupKeys = {
  current: (type: EBackupType) => ["backups", type, "current"] as const,
};

/**
 * What a backup dialog needs besides its own filters: the backup the business
 * already holds of this kind, and what to do with the answer to a request —
 * start the download when it is ready, or say that a notification will bring
 * the link when it is not.
 */
export function useBackup(type: EBackupType, enabled: boolean) {
  const { t } = useI18n();
  const current = useApiQueryKeyed(
    backupKeys.current(type),
    () => backupsService.current(type),
    { enabled, staleTime: 0 },
  );

  /** Hands the browser the file. The server removes it once it has gone out. */
  const download = (downloadPath: string) => {
    window.location.assign(backupDownloadUrl(downloadPath));
    notify.success(t("backups.downloadStarted"));
  };

  const handle = (answer: TRequestBackupResponse) => {
    if (answer.mode === "download") download(answer.downloadPath);
    else
      notify.info(
        t("backups.queued", {
          count: answer.rowCount,
          days: BACKUP_RETENTION_DAYS,
        }),
      );
  };

  return { existing: enabled ? (current.data ?? null) : null, download, handle };
}
