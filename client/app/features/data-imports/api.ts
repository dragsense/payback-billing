import type {
  EDataImportType,
  IDataImport,
  IDataImportUpload,
  IPaginatedResponse,
  TStartDataImportData,
} from "@payback-billing/contracts";
import { API_BASE_URL, apiRequest } from "~/lib/api";

/** A sheet can be several megabytes — well past the default request timeout. */
export const UPLOAD_TIMEOUT_MS = 120_000;

/** The import routes every module shares, under `imports/<type>`. */
export const dataImportsService = {
  /** Stores the sheet and reads its headings — nothing is imported yet. */
  upload(type: EDataImportType, file: File) {
    const form = new FormData();
    form.append("file", file);
    return apiRequest<IDataImportUpload>(`/imports/${type}/upload`, {
      method: "POST",
      data: form,
      timeout: UPLOAD_TIMEOUT_MS,
    });
  },

  start(type: EDataImportType, id: string, body: TStartDataImportData) {
    return apiRequest<IDataImport>(`/imports/${type}/${id}/start`, "POST", body);
  },

  cancel(type: EDataImportType, id: string) {
    return apiRequest<IDataImport>(`/imports/${type}/${id}/cancel`, "POST", {});
  },

  getOne(type: EDataImportType, id: string) {
    return apiRequest<IDataImport>(`/imports/${type}/${id}`);
  },

  list(type: EDataImportType, limit = 5) {
    return apiRequest<IPaginatedResponse<IDataImport>>(
      `/imports/${type}?page=1&limit=${limit}`,
    );
  },
};

/**
 * Plain links rather than XHR — the API is cookie-authenticated, so the
 * browser sends credentials on a normal navigation.
 */
export const dataImportUrls = {
  template: (type: EDataImportType) =>
    `${API_BASE_URL}/imports/${type}/template`,
};
