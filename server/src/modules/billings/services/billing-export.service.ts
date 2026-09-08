import { Injectable } from "@nestjs/common";
import ExcelJS from "exceljs";
import type { IReceivableAgingRow } from "../billings.service";

/** Excel writers for billing reports (streamed straight to the response). */
@Injectable()
export class BillingExportService {
  async exportReceivableAging(
    data: IReceivableAgingRow[],
  ): Promise<ExcelJS.Workbook> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Receivable Aging");

    worksheet.columns = [
      { header: "Invoice Number", key: "invoiceNumber", width: 20 },
      { header: "Email", key: "email", width: 30 },
      { header: "Total Amount", key: "totalAmount", width: 15 },
      { header: "Status", key: "status", width: 15 },
      { header: "Issue Date", key: "issueDate", width: 15 },
      { header: "Due Date", key: "dueDate", width: 15 },
      { header: "Days Past Due", key: "daysPastDue", width: 15 },
      { header: "Aging Bucket", key: "bucket", width: 15 },
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    for (const item of data) {
      worksheet.addRow({
        invoiceNumber: item.invoiceNumber || item.id,
        email: item.email ?? "",
        totalAmount: Number(item.totalAmount) || 0,
        status: item.status,
        issueDate: item.issueDate,
        dueDate: item.dueDate,
        daysPastDue: Number(item.daysPastDue) || 0,
        bucket: item.bucket,
      });
    }

    worksheet.getColumn("totalAmount").numFmt = "#,##0.00";
    worksheet.getColumn("daysPastDue").numFmt = "0";
    worksheet.getColumn("issueDate").numFmt = "mm/dd/yyyy";
    worksheet.getColumn("dueDate").numFmt = "mm/dd/yyyy";

    return workbook;
  }
}
