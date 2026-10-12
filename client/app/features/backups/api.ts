import type {
  EBackupType,
  IBackup,
  IBackupPreview,
  TRequestBackupResponse,
} from "@payback-billing/contracts";
import { API_BASE_URL, apiRequest } from "~/lib/api";

/** A small backup is built on the request itself — give it room. */
const REQUEST_TIMEOUT_MS = 120_000;

/** The backup routes every module shares, under `backups/<type>`. */
export const backupsService = {
  /** The business's one backup of this kind, if it has one. */
  async current(type: EBackupType) {
    const { backup } = await apiRequest<{ backup: IBackup | null }>(
      `/backups/${type}`,
    );
    return backup;
  },

  /** How many records these filters would back up. */
  preview(type: EBackupType, filters: Record<string, unknown> = {}) {
    return apiRequest<IBackupPreview>(`/backups/${type}/preview`, "POST", {
      filters,
    });
  },

  /** Makes the backup, replacing the last one of this kind. */
  request(type: EBackupType, filters: Record<string, unknown> = {}) {
    return apiRequest<TRequestBackupResponse>(`/backups/${type}`, {
      method: "POST",
      data: { filters },
      timeout: REQUEST_TIMEOUT_MS,
    });
  },
};

/**
 * A backup's download link. A plain link rather than XHR — the API is
 * cookie-authenticated, so the browser sends credentials on a normal
 * navigation. The file is removed once it has been downloaded.
 */
export const backupDownloadUrl = (downloadPath: string) =>
  `${API_BASE_URL}${downloadPath}`;
