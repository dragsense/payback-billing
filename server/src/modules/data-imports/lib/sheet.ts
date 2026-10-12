import { BadRequestException } from "@nestjs/common";
import {
  DATA_IMPORT_EXTENSIONS,
  DATA_IMPORT_MAX_FILE_SIZE,
  checkImportFile,
  importFileExtension,
} from "@payback-billing/contracts";
import ExcelJS from "exceljs";
import { Readable } from "node:stream";

export type TSheetColumn = {
  /** 1-based column position in the sheet. */
  index: number;
  name: string;
};

export type TSheetRow = {
  /** The row as the spreadsheet numbers it. */
  rowNumber: number;
  /** Cells by 1-based column position. */
  cells: unknown[];
};

export type TSheet = {
  columns: TSheetColumn[];
  rows: TSheetRow[];
};

/**
 * Refuses a file that is not a sheet the import can read: empty, over the
 * size limit, of another kind, or a workbook in name only.
 */
export function assertImportFile(
  file: Express.Multer.File | undefined,
  extensions: readonly string[] = DATA_IMPORT_EXTENSIONS,
): asserts file is Express.Multer.File {
  if (!file) throw new BadRequestException("A file is required");
  const allowed = extensions.map((extension) => `.${extension}`).join(", ");
  switch (checkImportFile({ name: file.originalname, size: file.size }, extensions)) {
    case "empty":
      throw new BadRequestException("The file is empty");
    case "tooLarge":
      throw new BadRequestException(
        `The file is too large — the limit is ${DATA_IMPORT_MAX_FILE_SIZE / (1024 * 1024)} MB`,
      );
    case "type":
      throw new BadRequestException(
        `Invalid file type. Please upload one of: ${allowed}`,
      );
  }
  // An .xlsx / .xlsm is a zip archive: a file renamed to look like one is not.
  const isWorkbook = importFileExtension(file.originalname) !== "csv";
  if (isWorkbook && !(file.buffer[0] === 0x50 && file.buffer[1] === 0x4b)) {
    throw new BadRequestException(
      "The file is not a valid Excel workbook. Save it as .xlsx and try again.",
    );
  }
}

/** A cell as plain data: formulas give their result, rich text its text. */
function plain(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date || typeof value !== "object") return value;
  if ("result" in value) return plain(value.result as ExcelJS.CellValue);
  if ("richText" in value) {
    return value.richText.map((part) => part.text).join("");
  }
  if ("text" in value) return value.text;
  return null;
}

const isBlank = (value: unknown) =>
  value === null || value === undefined || String(value).trim() === "";

/** Rows looked at, from the top, to find the one holding the headings. */
const HEADING_SEARCH_ROWS = 10;

/**
 * Reads the first sheet of a workbook, or a CSV.
 *
 * The heading row is the widest of the first few filled rows — a sheet often
 * opens with a title or a note above its headings, and those fill a cell or
 * two, not a row. Everything under it with anything in it is data.
 *
 * Headings are made unique ("Rate", "Rate (2)"): a column is chosen by its
 * heading, so two columns may not share one.
 */
export async function readSheet(
  buffer: Buffer,
  fileName: string,
): Promise<TSheet> {
  const workbook = new ExcelJS.Workbook();
  let worksheet: ExcelJS.Worksheet | undefined;
  try {
    if (importFileExtension(fileName) === "csv") {
      worksheet = await workbook.csv.read(Readable.from(buffer));
    } else {
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
      worksheet = workbook.worksheets[0];
    }
  } catch {
    throw new BadRequestException(
      "The file could not be read. Check that it is a valid Excel or CSV file.",
    );
  }
  if (!worksheet) throw new BadRequestException("The file has no sheet in it");

  const filled: TSheetRow[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const cells: unknown[] = [];
    row.eachCell({ includeEmpty: false }, (cell, index) => {
      cells[index] = plain(cell.value);
    });
    if (!cells.every(isBlank)) filled.push({ rowNumber, cells });
  });

  const width = (row: TSheetRow) =>
    row.cells.filter((value) => !isBlank(value)).length;
  let heading = 0;
  filled.slice(0, HEADING_SEARCH_ROWS).forEach((row, position) => {
    // Strictly wider only: of equally wide rows, the first is the heading.
    if (width(row) > width(filled[heading])) heading = position;
  });

  const columns: TSheetColumn[] = [];
  const used = new Map<string, number>();
  filled[heading]?.cells.forEach((value, index) => {
    if (isBlank(value)) return;
    const base = String(value).trim();
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    columns.push({ index, name: count === 1 ? base : `${base} (${count})` });
  });

  if (!columns.length) {
    throw new BadRequestException("The file has no column headings");
  }
  return { columns, rows: filled.slice(heading + 1) };
}
