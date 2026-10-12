/** The largest sheet an import accepts, in bytes (10 MB). */
export const DATA_IMPORT_MAX_FILE_SIZE = 10 * 1024 * 1024;

/** The most data rows one import carries. */
export const DATA_IMPORT_MAX_ROWS = 20_000;

/** Sheets a mapped import reads. */
export const DATA_IMPORT_EXTENSIONS = ["xlsx", "xlsm", "csv"] as const;

/** The FBR DSI template is a workbook — never a CSV. */
export const TAX_IMPORT_EXTENSIONS = ["xlsx", "xlsm"] as const;

export type TImportFileProblem = "empty" | "tooLarge" | "type";

/** `report.final.XLSX` → `xlsx`; `null` when the name has no extension. */
export function importFileExtension(name: string): string | null {
  const parts = name.split(".");
  return parts.length > 1 ? (parts.pop()?.toLowerCase() ?? null) : null;
}

/**
 * The one check both sides run on a sheet before it is uploaded and before
 * it is stored: not empty, within the size limit, of an accepted kind.
 * Returns what is wrong with it, or `null`.
 */
export function checkImportFile(
  file: { name: string; size: number },
  extensions: readonly string[] = DATA_IMPORT_EXTENSIONS,
): TImportFileProblem | null {
  if (file.size <= 0) return "empty";
  if (file.size > DATA_IMPORT_MAX_FILE_SIZE) return "tooLarge";
  const extension = importFileExtension(file.name);
  if (!extension || !extensions.includes(extension)) return "type";
  return null;
}
