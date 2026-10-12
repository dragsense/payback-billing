import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EBackupType,
  createBillingBackupSchema,
  type IBackupPreview,
  type TCreateBillingBackupData,
} from "@payback-billing/contracts";
import archiver from "archiver";
import ExcelJS from "exceljs";
import { PassThrough } from "node:stream";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import { BackupRegistry } from "../../backups";
import { BillingEntity, BillingLineItemEntity } from "../entities";
import { applyBackupScope } from "./billing-backup-scope";

export const BILLING_QUEUE = "billing";

/**
 * Columns mirror the FBR DSI import template so an exported workbook can be
 * fed straight back through the importer.
 */
const HEADERS = [
  "#",
  "Registration No",
  "Name",
  "Type",
  "Province",
  "Address",
  "Doc Type",
  "Doc No",
  "Date",
  "HS Code",
  "Sale Type",
  "Rate",
  "",
  "Qty",
  "UoM",
  "Subtotal",
  "Status",
  "Extra Tax",
  "Further Tax",
  "",
  "ST Withheld",
  "Total",
  "SRO No",
  "Item No",
  "Currency",
  "Description",
  "Email",
  "Due Date",
  "Title",
];

/**
 * The dialog's filters as they are stored on the backup: the recipient or
 * company it was opened for, and the flat filter map `applyBackupScope` reads
 * — `status`, `type`, `billingCurrency`, ISO `issueDateFrom/To`, `dueDateFrom/To`.
 */
function toStoredFilters(input: TCreateBillingBackupData): Record<string, string> {
  const iso = (value: Date | null | undefined) =>
    value ? new Date(value).toISOString() : undefined;
  const [issueFrom, issueTo] = input.issueDate ?? [];
  const [dueFrom, dueTo] = input.dueDate ?? [];
  return Object.fromEntries(
    Object.entries({
      userId: input.userId,
      companyId: input.companyId,
      status: input.status,
      type: input.type,
      billingCurrency: input.billingCurrency,
      issueDateFrom: iso(issueFrom),
      issueDateTo: iso(issueTo),
      dueDateFrom: iso(dueFrom),
      dueDateTo: iso(dueTo),
    }).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

/**
 * The billings backup: a zip of one workbook per year, a sheet per month.
 * Registered with the shared backups module, which keeps the one backup a
 * business holds, queues a large one, and removes it once downloaded.
 */
@Injectable()
export class BillingBackupService implements OnModuleInit {
  constructor(
    private readonly entityService: EntityService,
    private readonly registry: BackupRegistry,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      type: EBackupType.BILLINGS,
      title: () => "Billings backup",
      extension: "zip",
      parse: (filters) =>
        toStoredFilters(createBillingBackupSchema.parse(filters)),
      preview: (filters) => this.preview(filters),
      build: (filters) => this.build(filters),
    });
  }

  /** Tenant, recipient and the filters chosen when the backup was asked for. */
  private scope(filters: Record<string, unknown>) {
    const { userId, companyId, ...rest } = filters as Record<string, string>;
    return applyBackupScope(
      this.entityService.getRepository(BillingEntity).createQueryBuilder("billing"),
      {
        tenantId: RequestContext.get("tenantId") ?? null,
        userId: userId ?? null,
        companyId: companyId ?? null,
        filters: rest,
      },
    );
  }

  /** The billings these filters match — the count, and the sum per currency. */
  async preview(filters: Record<string, unknown>): Promise<IBackupPreview> {
    const rows = await this.scope(filters)
      .select('billing."billingCurrency"', "currency")
      .addSelect("COUNT(*)", "count")
      .addSelect("COALESCE(SUM(billing.amount), 0)", "amount")
      .groupBy('billing."billingCurrency"')
      .orderBy("count", "DESC")
      .getRawMany<{ currency: string; count: string; amount: string }>();

    const totals = rows.map((row) => ({
      currency: row.currency,
      count: Number(row.count),
      amount: Number(row.amount),
    }));
    return {
      count: totals.reduce((sum, row) => sum + row.count, 0),
      totals,
    };
  }

  private async build(
    filters: Record<string, unknown>,
  ): Promise<{ buffer: Buffer; rowCount: number }> {
    const years = await this.scope(filters)
      .select('DISTINCT EXTRACT(YEAR FROM billing."issueDate")', "year")
      .orderBy("year", "ASC")
      .getRawMany<{ year: string }>();

    const files: { name: string; buffer: Buffer }[] = [];
    let total = 0;
    for (const row of years) {
      const year = parseInt(row.year, 10);
      const billings = await this.scope(filters)
        .leftJoinAndSelect("billing.company", "company")
        .leftJoinAndSelect("company.user", "companyUser")
        .andWhere('EXTRACT(YEAR FROM billing."issueDate") = :year', { year })
        .orderBy('billing."issueDate"', "ASC")
        .getMany();
      if (billings.length === 0) continue;

      total += billings.length;
      files.push({
        name: `billing_backup_${year}.xlsx`,
        buffer: await this.buildYearWorkbook(year, billings),
      });
    }
    return { buffer: await this.zip(files), rowCount: total };
  }

  /** One sheet per month, one row per line item (billing fields repeated). */
  private async buildYearWorkbook(
    year: number,
    billings: BillingEntity[],
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const lineItemRepo = this.entityService.getRepository(BillingLineItemEntity);

    const byMonth = new Map<number, BillingEntity[]>();
    for (const billing of billings) {
      const month = new Date(billing.issueDate).getMonth();
      byMonth.set(month, [...(byMonth.get(month) ?? []), billing]);
    }

    for (let month = 0; month < 12; month++) {
      const monthName = new Date(year, month, 1).toLocaleString("default", {
        month: "long",
      });
      const worksheet = workbook.addWorksheet(monthName);
      worksheet.getRow(1).values = HEADERS;

      let rowIndex = 2;
      for (const billing of byMonth.get(month) ?? []) {
        // The billed company travels with the billing, so no lookup and no
        // per-user cache: each invoice reports the company it actually names.
        const company = billing.company ?? null;
        const taxRate = Number(billing.taxRate) || 0;
        const effectiveTaxRate = taxRate > 1 ? taxRate / 100 : taxRate;

        const stored = await lineItemRepo.find({
          where: { billingId: billing.id },
        });
        const lineItems = stored.length
          ? stored
          : [
              {
                quantity: 1,
                unitPrice: billing.amount,
                description: billing.description ?? "",
              } as BillingLineItemEntity,
            ];

        for (const item of lineItems) {
          const subtotal =
            (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
          const row = worksheet.getRow(rowIndex);
          row.getCell(1).value = rowIndex - 1;
          row.getCell(2).value = company?.ntn ?? "";
          row.getCell(3).value = `${billing.company?.user?.firstName ?? ""} ${
            billing.company?.user?.lastName ?? ""
          }`.trim();
          row.getCell(4).value = company?.isRegistered
            ? "Registered"
            : "Unregistered";
          row.getCell(5).value = company?.companyProvince ?? "";
          row.getCell(6).value = company?.companyAddress ?? "";
          row.getCell(7).value = billing.type ?? "";
          row.getCell(8).value = billing.externalRef ?? billing.invoiceRef ?? "";
          row.getCell(9).value = billing.issueDate
            ? new Date(billing.issueDate)
            : null;
          row.getCell(10).value = billing.hsCode ?? "";
          row.getCell(11).value = billing.saleType ?? "";
          row.getCell(12).value = effectiveTaxRate;
          row.getCell(14).value = Number(item.quantity) || 1;
          row.getCell(15).value = billing.uoM ?? "";
          row.getCell(16).value = subtotal;
          row.getCell(17).value = billing.status ?? "";
          row.getCell(18).value = billing.extraTax ?? "";
          row.getCell(19).value = billing.furtherTax ?? "";
          row.getCell(21).value = billing.stWithheldAtSource ?? "";
          row.getCell(22).value = subtotal + subtotal * effectiveTaxRate;
          row.getCell(23).value = billing.sroNo ?? "";
          row.getCell(24).value = billing.itemNo ?? "";
          row.getCell(25).value = billing.billingCurrency ?? "";
          row.getCell(26).value = item.description || billing.description || "";
          row.getCell(27).value = billing.company?.user?.email ?? "";
          row.getCell(28).value = billing.dueDate
            ? new Date(billing.dueDate)
            : null;
          row.getCell(29).value = billing.title ?? "";
          rowIndex++;
        }
      }
    }

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private zip(files: { name: string; buffer: Buffer }[]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const archive = archiver("zip", { zlib: { level: 9 } });
      const sink = new PassThrough();
      const chunks: Buffer[] = [];

      sink.on("data", (chunk: Buffer) => chunks.push(chunk));
      sink.on("end", () => resolve(Buffer.concat(chunks)));
      archive.on("error", reject);

      archive.pipe(sink);
      for (const file of files) archive.append(file.buffer, { name: file.name });
      void archive.finalize();
    });
  }
}
