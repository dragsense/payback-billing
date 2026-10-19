import { InjectQueue } from "@nestjs/bull";
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  ECompanyType,
  EBillingType,
  EDataImportStatus,
  EDataImportType,
  EIntegrationType,
  ENotificationType,
  type IBillingImportResult,
  type IMessageResponse,
  type TBillingImportData,
  type TCreateBillingData,
} from "@payback-billing/contracts";
import type { Queue } from "bull";
import ExcelJS from "exceljs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NotificationDispatcher } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../../../common/file-upload";
import { BusinessIntegrationsService } from "../../business-integrations";
import { ClientsService } from "../../clients";
import { CompaniesService } from "../../companies";
import { DataImportsService } from "../../data-imports";
import { BillingsService } from "../billings.service";
import { BILLING_QUEUE } from "./billing-backup.service";

const TEMPLATE_FILENAME = "billing-import-template.xlsm";

/**
 * Fixed column positions (1-based) of the FBR DSI import template — the
 * uploaded workbook is the template, so positions are read, not header-mapped.
 */
const COL = {
  registrationNo: 2, // B — Registration No
  buyerName: 3, // C — Name
  buyerType: 4, // D — Type (Registered / Unregistered)
  province: 5, // E — Sale Origination Province
  destination: 6, // F — Destination of Supply
  docType: 7, // G — Document Type
  docNumber: 8, // H — Document Number
  docDate: 9, // I — Date
  hsCodeDesc: 10, // J — HS Code Description
  saleType: 11, // K — Sale Type
  taxRate: 12, // L — Rate
  quantity: 14, // N — Quantity
  uom: 15, // O — UoM
  saleValue: 16, // P — Value of Sales Excluding Sales Tax
  salesTax: 17, // Q — Sales Tax / FED in ST Mode
  fixedNotifiedValue: 18, // R — Fixed / Notified value or Retail Price
  extraTax: 19, // S — Extra Tax
  furtherTax: 20, // T — Further Tax
  totalValuePfad: 21, // U — Total Value of Sales (PFAD only)
  stWithheldAtSource: 22, // V — ST Withheld at Source
  sroNo: 23, // W — SRO No. / Schedule No.
  itemNo: 24, // X — Item S. No.
  invoiceRef: 25, // Y — Invoice Reference No.
  productDesc: 28, // AB — Product Description
} as const;

/** Rows 1-5 are headers / metadata. */
const DATA_START_ROW = 6;

const toSafeNumber = (value: unknown): number => {
  const num = parseFloat(String(value ?? ""));
  return Number.isNaN(num) ? 0 : num;
};

export const PREPARE_BILLING_IMPORT_JOB = "prepare-billing-import";
export const PROCESS_BILLING_IMPORT_BATCH_JOB = "process-billing-import-batch";

/** Data rows per batch job. */
const IMPORT_BATCH_SIZE = 50;
/** Errors and unmatched NTNs kept on the result — it travels in job data. */
const IMPORT_RESULT_DETAIL_LIMIT = 50;
/** Never retried: a re-run would create the rows it already got through twice. */
const IMPORT_JOB_OPTIONS = { attempts: 1, removeOnComplete: 100 };

/** What every import job carries: the stored file and who asked for it. */
export type BillingImportJobData = {
  /** The import's row in `data_imports` — its status, totals and file. */
  importId: string;
  /** Its storage key. */
  fileKey: string;
  fileName: string;
  body: TBillingImportData;
  tenantId: string | null;
  userId: string | null;
  userLevel: number | null;
};

export type BillingImportBatchJobData = BillingImportJobData & {
  /** Inclusive sheet row ranges, one per batch. */
  batches: [number, number][];
  /** Data rows in the whole sheet. */
  total: number;
  /** The batch this job imports. */
  index: number;
  /** Running totals from the batches before it. */
  result: IBillingImportResult;
};

/**
 * Bulk billing creation from the FBR DSI Excel template.
 *
 * As in the old system, the request only uploads the file; the import itself
 * runs on the billing queue. It goes further than the old one by splitting the
 * sheet into batches, each its own job, run one after another.
 *
 * Every import is recorded in `data_imports`, the table the mapped imports
 * use: the row names the uploaded workbook and carries the running totals.
 * The workbook is not deleted here — the nightly import clean-up removes the
 * row and its file together.
 */
@Injectable()
export class BillingImportService {
  private readonly logger = new Logger(BillingImportService.name);

  constructor(
    private readonly billings: BillingsService,
    private readonly clients: ClientsService,
    private readonly companies: CompaniesService,
    private readonly businessIntegrations: BusinessIntegrationsService,
    private readonly dispatcher: NotificationDispatcher,
    private readonly imports: DataImportsService,
    @InjectQueue(BILLING_QUEUE) private readonly queue: Queue,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  /** Bundled template in build output, with source and legacy dist fallbacks. */
  getTemplatePath(): string {
    const candidates = [
      // Next to the bundled main.js in the built image.
      join(__dirname, "assets", TEMPLATE_FILENAME),
      join(process.cwd(), "build", "assets", TEMPLATE_FILENAME),
      join(process.cwd(), "dist", "assets", TEMPLATE_FILENAME),
      join(process.cwd(), "src", "assets", TEMPLATE_FILENAME),
      join(__dirname, "..", "..", "..", "assets", TEMPLATE_FILENAME),
    ];
    const found = candidates.find((candidate) => existsSync(candidate));
    if (!found) {
      throw new NotFoundException("Billing import template file not found");
    }
    return found;
  }

  /**
   * Step 1, on the request: store the uploaded workbook and queue the import.
   * Nothing is parsed here, so the request returns at once.
   */
  async queueImport(
    file: Express.Multer.File,
    body: TBillingImportData,
  ): Promise<IMessageResponse> {
    // Stored through the file manager and recorded as an import: the row
    // links the workbook, so the clean-up can find and remove it later.
    const record = await this.imports.createRecord(
      EDataImportType.BILLING_TAX,
      file,
      { options: body },
    );
    const fileKey = record.file?.path ?? "";

    try {
      await this.queue.add(
        PREPARE_BILLING_IMPORT_JOB,
        {
          importId: record.id,
          fileKey,
          fileName: file.originalname,
          body,
          tenantId: RequestContext.get("tenantId") ?? null,
          userId: RequestContext.get("userId") ?? null,
          userLevel: RequestContext.get("userLevel") ?? null,
        } satisfies BillingImportJobData,
        IMPORT_JOB_OPTIONS,
      );
    } catch (error) {
      // Nothing will ever import it — do not leave it behind.
      await this.imports.discard(record.id);
      throw error;
    }

    this.logger.log(`Billing import queued: ${fileKey}`);
    return {
      message:
        "Billing import started. You will be notified when it finishes.",
    };
  }

  /**
   * Step 2, on the queue: split the sheet's data rows into batches and queue
   * the first. A workbook that cannot be read ends the import here.
   */
  async prepare(data: BillingImportJobData): Promise<void> {
    // Cancelled while it waited in the queue.
    if (!(await this.imports.isActive(data.importId))) return;
    try {
      const worksheet = await this.loadWorksheet(data.fileKey);
      const rows: number[] = [];
      for (
        let rowNumber = DATA_START_ROW;
        rowNumber <= worksheet.rowCount;
        rowNumber++
      ) {
        if (cell(worksheet.getRow(rowNumber), COL.registrationNo)) {
          rows.push(rowNumber);
        }
      }

      // Each batch is an inclusive range of sheet rows.
      const batches: [number, number][] = [];
      for (let i = 0; i < rows.length; i += IMPORT_BATCH_SIZE) {
        batches.push([
          rows[i],
          rows[Math.min(i + IMPORT_BATCH_SIZE, rows.length) - 1],
        ]);
      }

      const result: IBillingImportResult = {
        success: 0,
        failed: 0,
        notFoundNtns: [],
        errors: [],
        message: "",
      };
      await this.imports.markProgress(data.importId, {
        status: EDataImportStatus.PROCESSING,
        totalRows: rows.length,
      });
      if (batches.length === 0) return await this.finish(data, result);

      this.logger.log(
        `Billing import ${data.fileKey}: ${rows.length} rows in ${batches.length} batches`,
      );
      await this.queueBatch({
        ...data,
        batches,
        total: rows.length,
        index: 0,
        result,
      });
    } catch (error) {
      await this.fail(data, error);
    }
  }

  /**
   * Step 3, on the queue: import one batch, then queue the next — batches run
   * strictly one after another, each as its own job, carrying the running
   * totals. The last one reports the outcome.
   */
  async processBatch(data: BillingImportBatchJobData): Promise<void> {
    // A cancel between batches ends the chain here.
    if (!(await this.imports.isActive(data.importId))) return;
    const [from, to] = data.batches[data.index];
    const result = data.result;
    try {
      const worksheet = await this.loadWorksheet(data.fileKey);
      await this.importRows(worksheet, from, to, data.body, result);
    } catch (error) {
      // A batch that cannot run at all does not stop the ones after it.
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Billing import ${data.fileKey} rows ${from}-${to} failed: ${message}`,
      );
      result.errors.push({ ntn: `rows ${from}-${to}`, error: message });
    }
    // Kept short — the whole result rides in the next job's data.
    result.errors = result.errors.slice(0, IMPORT_RESULT_DETAIL_LIMIT);
    result.notFoundNtns = [...new Set(result.notFoundNtns)].slice(
      0,
      IMPORT_RESULT_DETAIL_LIMIT,
    );

    await this.imports.markProgress(data.importId, {
      processedRows: Math.min((data.index + 1) * IMPORT_BATCH_SIZE, data.total),
      ...this.totals(result),
    });

    if (data.index + 1 < data.batches.length) {
      try {
        await this.queueBatch({ ...data, index: data.index + 1, result });
      } catch (error) {
        // The chain cannot continue, so this is where the import ends.
        await this.fail(data, error);
      }
    } else {
      await this.finish(data, result);
    }
  }

  private async queueBatch(data: BillingImportBatchJobData): Promise<void> {
    await this.queue.add(
      PROCESS_BILLING_IMPORT_BATCH_JOB,
      data,
      IMPORT_JOB_OPTIONS,
    );
  }

  /** The running result as the import row's own columns. */
  private totals(result: IBillingImportResult) {
    return {
      successCount: result.success,
      failedCount: result.failed,
      // An error without a failure is a row left out on purpose — a duplicate.
      skippedCount: Math.max(0, result.errors.length - result.failed),
      errors: result.errors.map((item) => ({
        row: null,
        message: `${item.ntn}: ${item.error}`,
      })),
    };
  }

  /** Tell whoever uploaded the file how it went, and close the import. */
  private async finish(
    data: BillingImportJobData,
    result: IBillingImportResult,
  ): Promise<void> {
    const unmatched = result.notFoundNtns.length
      ? ` Unmatched NTNs: ${result.notFoundNtns.join(", ")}.`
      : "";
    const skipped = result.errors.length - result.failed;
    try {
      await this.dispatcher.notify({
        recipients: [data.userId],
        includeActor: true,
        title: "Billing import completed",
        message: `${data.fileName}: ${result.success} created, ${result.failed} failed${
          skipped > 0 ? `, ${skipped} skipped` : ""
        }.${unmatched}`,
        type: result.failed
          ? ENotificationType.WARNING
          : ENotificationType.SUCCESS,
        entityType: "billing",
        metadata: {
          event: "import",
          fileName: data.fileName,
          success: result.success,
          failed: result.failed,
          errors: result.errors,
        },
      });
      this.logger.log(
        `Billing import ${data.fileKey} complete: ${result.success} created, ${result.failed} failed`,
      );
    } finally {
      await this.imports.markProgress(data.importId, {
        status: EDataImportStatus.COMPLETED,
        ...this.totals(result),
        message: `${result.success} created, ${result.failed} failed${
          skipped > 0 ? `, ${skipped} skipped` : ""
        }.${unmatched}`,
        completedAt: new Date(),
      });
    }
  }

  private async fail(data: BillingImportJobData, error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error(`Billing import ${data.fileKey} failed: ${message}`);
    try {
      await this.dispatcher.notify({
        recipients: [data.userId],
        includeActor: true,
        title: "Billing import failed",
        message: `${data.fileName}: ${message}`,
        type: ENotificationType.ERROR,
        entityType: "billing",
        metadata: { event: "import", fileName: data.fileName },
      });
    } finally {
      await this.imports.markProgress(data.importId, {
        status: EDataImportStatus.FAILED,
        message,
        completedAt: new Date(),
      });
    }
  }

  /**
   * Closes the import of a job that died outright, so its row never sits at
   * "processing" — and the person who uploaded the file hears about it.
   */
  abandon(importId: string, reason: string): Promise<void> {
    return this.imports.fail(importId, reason);
  }

  private async loadWorksheet(fileKey: string): Promise<ExcelJS.Worksheet> {
    const stream = await this.storage.getReadStream(fileKey);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      Buffer.concat(chunks) as unknown as ArrayBuffer,
    );
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new BadRequestException("Excel file is empty or invalid");
    }
    return worksheet;
  }

  /** Creates a billing for every data row in `from..to`, adding to `result`. */
  private async importRows(
    worksheet: ExcelJS.Worksheet,
    from: number,
    to: number,
    body: TBillingImportData,
    result: IBillingImportResult,
  ): Promise<void> {
    const tenantId = RequestContext.get("tenantId") ?? null;
    // The sheet is an FBR DSI template, so imported lines are taxable as long
    // as the business can file at all — which authority they go to is decided
    // per billing when it is sent.
    const linesTaxable = (
      await this.businessIntegrations.listEnabledTypesForTenant(tenantId)
    ).includes(EIntegrationType.FBR);
    // Every row bills in the business's default currency; the dialog's rates
    // cover the authorities filed in another one.
    const billingCurrency = await this.billings.defaultCurrency();

    for (let rowNumber = from; rowNumber <= to; rowNumber++) {
      const row = worksheet.getRow(rowNumber);
      const registrationNo = cell(row, COL.registrationNo);
      if (!registrationNo) continue;

      const docNumber = cell(row, COL.docNumber);
      const buyerName = cell(row, COL.buyerName) || registrationNo;

      try {
        const companyId = await this.resolveCompany(
          registrationNo,
          buyerName,
          tenantId,
          body,
        );
        if (!companyId) {
          result.notFoundNtns.push(registrationNo);
          result.failed += 1;
          continue;
        }

        // Dedup — same document number already imported for this company.
        if (docNumber) {
          const existing = await this.billings.findByExternalRef(
            docNumber,
            companyId,
          );
          if (existing) {
            result.errors.push({
              ntn: registrationNo,
              error: `Billing with document number "${docNumber}" already exists for this company — skipped`,
            });
            continue;
          }
        }

        const saleValue = toSafeNumber(cell(row, COL.saleValue));
        const quantity = toSafeNumber(cell(row, COL.quantity)) || 1;
        const taxRate = this.parseFbrTaxRate(row.getCell(COL.taxRate).value);

        const hsCodeDesc = cell(row, COL.hsCodeDesc);
        // HS code is the part before the colon, e.g. "1701.9910" from "1701.9910:-".
        const hsCode = hsCodeDesc ? hsCodeDesc.split(":")[0].trim() : null;

        const productDesc = cell(row, COL.productDesc);
        // Invoice Reference No. — blank lets `create` assign the next number.
        const invoiceRef = cell(row, COL.invoiceRef);
        const docType = cell(row, COL.docType) || EBillingType.SALE_INVOICE;
        const issueDate = this.parseDate(row.getCell(COL.docDate).value);
        const dueDate = new Date(issueDate.getTime() + 7 * 24 * 60 * 60 * 1000);

        const isKnownType = Object.values(EBillingType).includes(
          docType as EBillingType,
        );
        const description =
          productDesc ||
          `Sales invoice for ${buyerName} (NTN: ${registrationNo})`;

        const input: TCreateBillingData = {
          title: `Invoice ${docNumber ?? registrationNo} — ${buyerName}`,
          description,
          externalRef: docNumber,
          invoiceRef,
          taxRate,
          issueDate,
          dueDate,
          type: isKnownType
            ? (docType as EBillingType)
            : EBillingType.SALE_INVOICE,
          billingCurrency,
          companyId,
          hsCode,
          uoM: cell(row, COL.uom),
          saleType: cell(row, COL.saleType),
          sroNo: cell(row, COL.sroNo),
          itemNo: cell(row, COL.itemNo),
          extraTax: toSafeNumber(cell(row, COL.extraTax)),
          furtherTax: toSafeNumber(cell(row, COL.furtherTax)),
          stWithheldAtSource: toSafeNumber(cell(row, COL.stWithheldAtSource)),
          // The dialog's ticked authorities — every row is filed with them.
          integrationTypes: body.integrationTypes ?? [],
          taxFilingRates: body.taxFilingRates ?? [],
          lineItems:
            saleValue > 0
              ? [
                  {
                    description,
                    quantity,
                    unitPrice: saleValue,
                    isTaxable: linesTaxable,
                  },
                ]
              : [],
        };

        // A sheet number already in use gets the row number appended
        // (INV-001 → INV-001-7) rather than failing the row.
        await this.billings.create(input, { force: true, rowNumber });
        result.success += 1;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        this.logger.error(
          `Failed to import billing for NTN ${registrationNo}: ${message}`,
        );
        result.failed += 1;
        result.errors.push({ ntn: registrationNo, error: message });
      }
    }
  }

  /**
   * An explicit `companyId` must match the row's NTN; otherwise the NTN is
   * looked up, optionally creating a client for it.
   *
   * NTNs are not unique, so the lookup takes the oldest match and then checks
   * it belongs to this tenant — an NTN registered in another business never
   * resolves here.
   */
  private async resolveCompany(
    registrationNo: string,
    buyerName: string,
    tenantId: string | null,
    body: TBillingImportData,
  ): Promise<string | null> {
    if (body.companyId) {
      // A pinned company must still be a buyer, and must match the row's NTN.
      const pinned = await this.companies.findById(body.companyId);
      if (
        !pinned ||
        pinned.type !== ECompanyType.BUYER ||
        pinned.ntn !== registrationNo
      ) {
        return null;
      }
      return pinned.id;
    }

    // Resolved through `clients` in this tenant, where a buyer NTN is unique —
    // so there is at most one match and no cross-tenant leak.
    let company = await this.companies.findBuyerByNtn(registrationNo, tenantId);

    if (!company && body.createClient) {
      // The sheet has one name column: its last word is the last name and the
      // rest the first name. A single word serves as both.
      const words = buyerName.trim().split(/\s+/);
      const lastName = words[words.length - 1];
      const firstName = words.slice(0, -1).join(" ") || lastName;
      try {
        await this.clients.create({
          user: {
            mode: "new",
            firstName,
            lastName,
            email: `client-${registrationNo}@email.com`,
          },
          company: {
            companyName: buyerName,
            ntn: registrationNo,
          },
        });
        company = await this.companies.findBuyerByNtn(registrationNo, tenantId);
      } catch (error) {
        this.logger.error(
          `Failed to create client for NTN ${registrationNo}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return company?.id ?? null;
  }

  private parseDate(raw: ExcelJS.CellValue): Date {
    if (raw instanceof Date) return raw;
    if (typeof raw === "number") {
      // Excel serial date → epoch ms.
      return new Date(Math.round((raw - 25569) * 86400 * 1000));
    }
    if (typeof raw === "string" && raw) {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }

  /**
   * The FBR "Rate" column mixes formats:
   *   0.17 / 0.005            → fractions, ×100
   *   "17% along with rupees" → leading percentage
   *   "Rs.700/MT", "100/SqY"  → per-unit levies, not a percentage → 0
   *   "Exempt", "DTRE"        → 0
   */
  parseFbrTaxRate(raw: unknown): number {
    if (raw === null || raw === undefined || raw === "") return 0;

    if (typeof raw === "number") {
      if (Number.isNaN(raw) || raw === 0) return 0;
      return raw < 1 ? parseFloat((raw * 100).toFixed(4)) : raw;
    }

    const str = String(raw).trim();
    if (!str || str.toLowerCase() === "rate") return 0;
    if (["exempt", "dtre", "zero"].some((k) => str.toLowerCase().startsWith(k))) {
      return 0;
    }
    if (/^rs\.?\s*/i.test(str)) return 0;
    if (/^\d[\d.]*\s*\//.test(str)) return 0;

    const percentMatch = str.match(/^([\d.]+)\s*%/);
    if (percentMatch) {
      const value = parseFloat(percentMatch[1]);
      return Number.isNaN(value) ? 0 : value;
    }

    const num = parseFloat(str);
    if (Number.isNaN(num)) return 0;
    return num < 1 ? parseFloat((num * 100).toFixed(4)) : num;
  }
}

function cell(row: ExcelJS.Row, index: number): string | null {
  const value = row.getCell(index).value;
  if (value === null || value === undefined) return null;
  const text =
    typeof value === "object" && "result" in value
      ? String((value as { result: unknown }).result ?? "")
      : String(value);
  return text.trim() || null;
}
