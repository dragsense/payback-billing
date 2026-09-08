import { Process, Processor } from "@nestjs/bull";
import { Injectable, Logger } from "@nestjs/common";
import { EBillingBackupStatus } from "@payback-billing/contracts";
import archiver from "archiver";
import type { Job } from "bull";
import ExcelJS from "exceljs";
import { PassThrough } from "node:stream";
import { RequestContext } from "../../../common/context";
import { EntityService } from "../../../common/database";
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../../../common/file-upload";
import { Inject } from "@nestjs/common";
import { CompanyInformationService } from "../../company-information";
import { BillingEntity, BillingLineItemEntity } from "../entities";
import {
  BILLING_QUEUE,
  BillingBackupService,
  CREATE_BILLING_BACKUP_JOB,
} from "./billing-backup.service";

type BackupJobData = {
  backupId: string;
  tenantId: string | null;
  userId: string | null;
};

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
];

@Processor(BILLING_QUEUE)
@Injectable()
export class BillingBackupProcessor {
  private readonly logger = new Logger(BillingBackupProcessor.name);

  constructor(
    private readonly backups: BillingBackupService,
    private readonly entityService: EntityService,
    private readonly companyInformation: CompanyInformationService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  @Process(CREATE_BILLING_BACKUP_JOB)
  async handleCreateBackup(job: Job<BackupJobData>): Promise<void> {
    const { backupId, tenantId, userId } = job.data;

    await RequestContext.run(async () => {
      if (tenantId) RequestContext.set("tenantId", tenantId);
      if (userId) RequestContext.set("userId", userId);

      try {
        await this.processBackup(backupId);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Billing backup ${backupId} failed: ${message}`);
        await this.backups.markProgress(backupId, {
          status: EBillingBackupStatus.FAILED,
          message,
        });
        throw error;
      }
    });
  }

  private async processBackup(backupId: string): Promise<void> {
    const backup = await this.backups.get(backupId);
    await this.backups.markProgress(backupId, {
      status: EBillingBackupStatus.PROCESSING,
    });

    const repo = this.entityService.getRepository(BillingEntity);
    const scope = () => {
      const qb = repo
        .createQueryBuilder("billing")
        .where("billing.deletedAt IS NULL");
      if (backup.tenantId) {
        qb.andWhere("billing.tenantId = :tenantId", {
          tenantId: backup.tenantId,
        });
      } else {
        qb.andWhere("billing.tenantId IS NULL");
      }
      if (backup.userId) {
        qb.andWhere("billing.recipientUserId = :userId", {
          userId: backup.userId,
        });
      }
      return qb;
    };

    const years = await scope()
      .select('DISTINCT EXTRACT(YEAR FROM billing."issueDate")', "year")
      .orderBy("year", "ASC")
      .getRawMany<{ year: string }>();

    if (years.length === 0) {
      await this.backups.markProgress(backupId, {
        status: EBillingBackupStatus.COMPLETED,
        message: "No billings found to backup",
      });
      return;
    }

    const files: { name: string; buffer: Buffer }[] = [];
    let total = 0;
    let firstDate: Date | null = null;
    let lastDate: Date | null = null;

    for (const row of years) {
      const year = parseInt(row.year, 10);
      const billings = await scope()
        .leftJoinAndSelect("billing.recipientUser", "recipientUser")
        .andWhere('EXTRACT(YEAR FROM billing."issueDate") = :year', { year })
        .orderBy('billing."issueDate"', "ASC")
        .getMany();

      if (billings.length === 0) continue;

      const first = billings[0].issueDate;
      const last = billings[billings.length - 1].issueDate;
      if (!firstDate || first < firstDate) firstDate = first;
      if (!lastDate || last > lastDate) lastDate = last;
      total += billings.length;

      files.push({
        name: `billing_backup_${year}.xlsx`,
        buffer: await this.buildYearWorkbook(year, billings),
      });
    }

    if (files.length === 0) {
      await this.backups.markProgress(backupId, {
        status: EBillingBackupStatus.COMPLETED,
        message: "No billings found to backup",
      });
      return;
    }

    const zip = await this.zip(files);
    const key = `backups/billing/${backup.fileName}`;
    await this.storage.upload(key, zip, "application/zip");

    await this.backups.markProgress(backupId, {
      status: EBillingBackupStatus.COMPLETED,
      filePath: key,
      fileSize: zip.length,
      startDate: firstDate,
      endDate: lastDate,
      message: `Backup completed successfully. ${total} billings backed up.`,
    });
    this.logger.log(`Billing backup ${backupId} completed (${files.length} files)`);
  }

  /** One sheet per month, one row per line item (billing fields repeated). */
  private async buildYearWorkbook(
    year: number,
    billings: BillingEntity[],
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const lineItemRepo = this.entityService.getRepository(BillingLineItemEntity);
    const companyCache = new Map<string, { ntn: string | null; isRegistered: boolean; companyProvince: string | null; companyAddress: string | null } | null>();

    const getCompany = async (userId?: string | null) => {
      if (!userId) return null;
      if (companyCache.has(userId)) return companyCache.get(userId) ?? null;
      const found = await this.companyInformation.findByUserId(userId);
      const mapped = found
        ? {
            ntn: found.ntn ?? null,
            isRegistered: Boolean(found.isRegistered),
            companyProvince: found.companyProvince ?? null,
            companyAddress: found.companyAddress ?? null,
          }
        : null;
      companyCache.set(userId, mapped);
      return mapped;
    };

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
        const company = await getCompany(billing.recipientUserId);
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
          row.getCell(3).value = `${billing.recipientUser?.firstName ?? ""} ${
            billing.recipientUser?.lastName ?? ""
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
          row.getCell(27).value = billing.recipientUser?.email ?? "";
          row.getCell(28).value = billing.dueDate
            ? new Date(billing.dueDate)
            : null;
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
