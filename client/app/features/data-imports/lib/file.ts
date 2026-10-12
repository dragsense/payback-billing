import {
  DATA_IMPORT_EXTENSIONS,
  DATA_IMPORT_MAX_FILE_SIZE,
  EDataImportStatus,
  checkImportFile,
} from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

type Translate = (
  key: TranslationKey,
  params?: Record<string, string | number>,
) => string;

/** `.xlsx,.xlsm,.csv` — for a file input's `accept`. */
export const acceptOf = (extensions: readonly string[]) =>
  extensions.map((extension) => `.${extension}`).join(",");

/**
 * What is wrong with a chosen sheet, in words — or `null` when it can be
 * uploaded. The server runs the same check; this one saves the round trip.
 */
export function importFileError(
  file: File,
  t: Translate,
  extensions: readonly string[] = DATA_IMPORT_EXTENSIONS,
): string | null {
  switch (checkImportFile(file, extensions)) {
    case "empty":
      return t("dataImports.file.empty");
    case "tooLarge":
      return t("dataImports.file.tooLarge", {
        size: DATA_IMPORT_MAX_FILE_SIZE / (1024 * 1024),
      });
    case "type":
      return t("dataImports.file.type", {
        types: extensions.map((extension) => `.${extension}`).join(", "),
      });
    default:
      return null;
  }
}

/** An import that is over — nothing more will change on it. */
export const isImportFinished = (status: EDataImportStatus) =>
  status === EDataImportStatus.COMPLETED ||
  status === EDataImportStatus.FAILED ||
  status === EDataImportStatus.CANCELLED;
