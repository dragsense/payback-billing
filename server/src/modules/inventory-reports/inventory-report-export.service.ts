import { Injectable } from "@nestjs/common";
import {
  EInventoryReportColumnType,
  type IInventoryReport,
  type IInventoryReportColumn,
} from "@payback-billing/contracts";
import ExcelJS from "exceljs";

const T = EInventoryReportColumnType;

const WIDTH: Record<EInventoryReportColumnType, number> = {
  [T.TEXT]: 28,
  [T.NUMBER]: 12,
  [T.QUANTITY]: 14,
  [T.MONEY]: 16,
  [T.DATE]: 13,
};

const NUMBER_FORMAT: Partial<Record<EInventoryReportColumnType, string>> = {
  [T.NUMBER]: "#,##0.##",
  [T.QUANTITY]: "#,##0.####",
  [T.MONEY]: "#,##0.00",
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const isNumeric = (column: IInventoryReportColumn) => column.type !== T.TEXT && column.type !== T.DATE;

/** A cell as text, for the printed page. */
function printed(column: IInventoryReportColumn, value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (!isNumeric(column)) return String(value);
  const places = column.type === T.MONEY ? 2 : column.type === T.QUANTITY ? 4 : 2;
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: column.type === T.MONEY ? 2 : 0,
    maximumFractionDigits: places,
  });
}

/**
 * A report as a file: an Excel workbook, or a page laid out for printing —
 * which is how this project makes a PDF (print to PDF from the browser, as
 * invoices do).
 */
@Injectable()
export class InventoryReportExportService {
  toWorkbook(report: IInventoryReport): ExcelJS.Workbook {
    const workbook = new ExcelJS.Workbook();
    // Excel caps a sheet name at 31 characters and refuses a few symbols.
    const worksheet = workbook.addWorksheet(
      report.title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31),
    );

    worksheet.columns = report.columns.map((column) => ({
      header: column.label,
      key: column.key,
      width: WIDTH[column.type],
    }));
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    for (const row of report.rows) {
      worksheet.addRow(
        Object.fromEntries(
          report.columns.map((column) => [column.key, row[column.key] ?? null]),
        ),
      );
    }
    // One totals row per currency, where the rows are in more than one.
    for (const total of report.totals ?? []) {
      const added = worksheet.addRow(
        Object.fromEntries(
          report.columns.map((column, index) => [
            column.key,
            total[column.key] ?? (index === 0 ? "Total" : null),
          ]),
        ),
      );
      added.font = { bold: true };
    }

    for (const column of report.columns) {
      const format = NUMBER_FORMAT[column.type];
      if (format) worksheet.getColumn(column.key).numFmt = format;
    }
    return workbook;
  }

  toHtml(report: IInventoryReport, subtitle: string): string {
    const cell = (column: IInventoryReportColumn, value: unknown, tag = "td") =>
      `<${tag} class="${isNumeric(column) ? "num" : ""}">${escapeHtml(printed(column, value))}</${tag}>`;

    const head = report.columns
      .map(
        (column) =>
          `<th class="${isNumeric(column) ? "num" : ""}">${escapeHtml(column.label)}</th>`,
      )
      .join("");
    const body = report.rows
      .map(
        (row) =>
          `<tr>${report.columns.map((column) => cell(column, row[column.key])).join("")}</tr>`,
      )
      .join("");
    // One totals row per currency, where the rows are in more than one.
    const foot = report.totals
      ? `<tfoot>${report.totals
          .map(
            (total) =>
              `<tr>${report.columns
                .map((column, index) =>
                  total[column.key] !== undefined && total[column.key] !== null
                    ? cell(column, total[column.key], "th")
                    : `<th>${index === 0 ? "Total" : ""}</th>`,
                )
                .join("")}</tr>`,
          )
          .join("")}</tfoot>`
      : "";

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(report.title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 24px; color: #111827; font: 12px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
  h1 { margin: 0 0 2px; font-size: 18px; }
  .meta { margin: 0 0 16px; color: #6b7280; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }
  thead th { background: #f3f4f6; border-bottom: 1px solid #d1d5db; }
  tfoot th { border-top: 2px solid #9ca3af; border-bottom: 0; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .empty { padding: 24px 0; color: #6b7280; }
  .print-bar { position: fixed; top: 12px; right: 12px; }
  .print-bar button { height: 32px; padding: 0 14px; border: 1px solid #1f2937; border-radius: 7px; background: #1f2937; color: #fff; font: inherit; cursor: pointer; }
  @media print { .print-bar { display: none !important; } body { margin: 0; } thead { display: table-header-group; } }
</style>
</head>
<body>
  <div class="print-bar"><button type="button" onclick="window.print()">Print / save as PDF</button></div>
  <h1>${escapeHtml(report.title)}</h1>
  <p class="meta">${escapeHtml(subtitle)}</p>
  ${
    report.rows.length
      ? `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table>`
      : `<p class="empty">Nothing to report.</p>`
  }
</body>
</html>`;
  }
}
