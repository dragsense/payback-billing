import ExcelJS from "exceljs";
import type { TImportFieldDef } from "../data-import.types";

/**
 * A sheet under a module's own column headings — the import template, and
 * the backup: what this writes, the import reads back.
 */
export async function buildSheet(
  name: string,
  fields: TImportFieldDef[],
  rows: Record<string, unknown>[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(name);
  worksheet.columns = fields.map((field) => ({
    header: field.label,
    key: field.key,
    width: Math.max(14, field.label.length + 4),
  }));
  worksheet.getRow(1).font = { bold: true };
  for (const row of rows) worksheet.addRow(row);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
