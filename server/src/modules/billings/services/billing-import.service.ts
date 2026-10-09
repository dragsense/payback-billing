import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  ECompanyType,
  EBillingType,
  EIntegrationType,
  ESubscriptionBillingCurrency,
  type IBillingImportResult,
  type TBillingImportData,
  type TCreateBillingData,
} from "@payback-billing/contracts";
import ExcelJS from "exceljs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { RequestContext } from "../../../common/context";
import { BusinessIntegrationsService } from "../../business-integrations";
import { ClientsService } from "../../clients";
import { CompaniesService } from "../../companies";
import { BillingsService } from "../billings.service";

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

/**
 * Bulk billing creation from the FBR DSI Excel template.
 *
 * Deviation from the old system: the old controller uploaded the file, emitted
 * `billing.import.requested` and processed it on a Bull queue. Here the parse
 * runs inline on the request and returns the per-row result directly — the
 * queue only existed to keep the HTTP request short, and no other part of the
 * import depended on it.
 */
@Injectable()
export class BillingImportService {
  private readonly logger = new Logger(BillingImportService.name);

  constructor(
    private readonly billings: BillingsService,
    private readonly clients: ClientsService,
    private readonly companies: CompaniesService,
    private readonly businessIntegrations: BusinessIntegrationsService,
  ) {}

  /** Bundled template — `dist/assets` in a build, `src/assets` in dev. */
  getTemplatePath(): string {
    const candidates = [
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

  async importFromExcel(
    file: Express.Multer.File,
    body: TBillingImportData,
  ): Promise<IBillingImportResult> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file.buffer as unknown as ArrayBuffer);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new BadRequestException("Excel file is empty or invalid");
    }

    const tenantId = RequestContext.get("tenantId") ?? null;
    // The sheet is an FBR DSI template, so imported lines are taxable as long
    // as the business can file at all — which authority they go to is decided
    // per billing when it is sent.
    const linesTaxable = (
      await this.businessIntegrations.listEnabledTypesForTenant(tenantId)
    ).includes(EIntegrationType.FBR);

    const result: IBillingImportResult = {
      success: 0,
      failed: 0,
      notFoundNtns: [],
      errors: [],
      message: "",
    };

    for (
      let rowNumber = DATA_START_ROW;
      rowNumber <= worksheet.rowCount;
      rowNumber++
    ) {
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
          billingCurrency: ESubscriptionBillingCurrency.PKR,
          companyId,
          hsCode,
          uoM: cell(row, COL.uom),
          saleType: cell(row, COL.saleType),
          sroNo: cell(row, COL.sroNo),
          itemNo: cell(row, COL.itemNo),
          extraTax: toSafeNumber(cell(row, COL.extraTax)),
          furtherTax: toSafeNumber(cell(row, COL.furtherTax)),
          stWithheldAtSource: toSafeNumber(cell(row, COL.stWithheldAtSource)),
          /**
           * Carried per row, so an import files exactly the invoices whose buyer
           * is registered with an authority — the rest are created and left
           * unfiled rather than failing the import.
           */
          sendToTaxAuthority: body.sendToTaxAuthority === true,
          // The dialog's explicit choice — wins over the flag above.
          sendToIntegration: body.sendToIntegration ?? null,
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

    result.message = `Import complete: ${result.success} created, ${result.failed} failed.`;
    return result;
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
      try {
        await this.clients.create({
          user: {
            mode: "new",
            firstName: buyerName,
            lastName: buyerName,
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
