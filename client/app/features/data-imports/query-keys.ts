import type { EDataImportType } from "@payback-billing/contracts";

export const dataImportKeys = {
  all: ["data-imports"] as const,
  recent: (type: EDataImportType) =>
    [...dataImportKeys.all, type, "recent"] as const,
  detail: (type: EDataImportType, id: string) =>
    [...dataImportKeys.all, type, "detail", id] as const,
};
