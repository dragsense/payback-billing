import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  EBillingType,
  EIntegrationType,
  ESubscriptionBillingCurrency,
  ETaxAuthority,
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
import { CompanyInformationService } from "../../company-information";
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
    private readonly companyInformation: CompanyInformationService,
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
    // Which client company profile the sheet's NTNs are read against. A
    // business with no integrations can only import against the default one,
    // so an integration must be enabled before it can be picked here.
    const integrationType = body.integrationType ?? null;
    if (integrationType) {
      await this.businessIntegrations.assertEnabledForTenant(
        tenantId,
        integrationType,
      );
    }
    // The sheet is an FBR DSI template: lines file with the chosen
    // integration, else FBR when the business has it, else no authority.
    const lineAuthority: ETaxAuthority = integrationType
      ? (integrationType as unknown as ETaxAuthority)
      : (await this.businessIntegrations.listEnabledTypesForTenant(tenantId)).includes(
            EIntegrationType.FBR,
          )
        ? ETaxAuthority.FBR
        : ETaxAuthority.NONE;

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
        const recipientUserId = await this.resolveRecipient(
          registrationNo,
          buyerName,
          tenantId,
          integrationType,
          body,
        );
        if (!recipientUserId) {
          result.notFoundNtns.push(registrationNo);
          result.failed += 1;
          continue;
        }

        // Dedup — same document number already imported for this recipient.
        if (docNumber) {
          const existing = await this.billings.findByExternalRef(
            docNumber,
            recipientUserId,
          );
          if (existing) {
            result.errors.push({
              ntn: registrationNo,
              error: `Billing with document number "${docNumber}" already exists for this recipient — skipped`,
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
          amount: saleValue,
          taxRate,
          issueDate,
          dueDate,
          type: isKnownType
            ? (docType as EBillingType)
            : EBillingType.SALE_INVOICE,
          billingCurrency: ESubscriptionBillingCurrency.PKR,
          recipientUserId,
          isCashable: true,
          hsCode,
          uoM: cell(row, COL.uom),
          saleType: cell(row, COL.saleType),
          sroNo: cell(row, COL.sroNo),
          itemNo: cell(row, COL.itemNo),
          extraTax: cell(row, COL.extraTax),
          furtherTax: String(toSafeNumber(cell(row, COL.furtherTax))),
          stWithheldAtSource: String(
            toSafeNumber(cell(row, COL.stWithheldAtSource)),
          ),
          lineItems:
            saleValue > 0
              ? [
                  {
                    description,
                    quantity,
                    unitPrice: saleValue,
                    taxAuthority: lineAuthority,
                  },
                ]
              : [],
        };

        await this.billings.create(input);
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
   * An explicit `recipientUserId` must match the row's NTN; otherwise the NTN
   * is looked up, optionally creating a client for it.
   *
   * Every lookup is scoped to `integrationType` — a client's FBR and PRA
   * profiles may carry different NTNs, so an FBR sheet must not resolve
   * against a PRA registration. There is no fallback to the default profile:
   * a client without the chosen profile counts as not found.
   */
  private async resolveRecipient(
    registrationNo: string,
    buyerName: string,
    tenantId: string | null,
    integrationType: EIntegrationType | null,
    body: TBillingImportData,
  ): Promise<string | null> {
    if (body.recipientUserId) {
      const company = await this.companyInformation.findByUserId(
        body.recipientUserId,
        integrationType,
      );
      if (!company || company.ntn !== registrationNo) return null;
      return body.recipientUserId;
    }

    let company = await this.companyInformation.findByNtnForIntegration(
      registrationNo,
      integrationType,
    );

    if ((!company || company.tenantId !== tenantId) && body.createClient) {
      try {
        await this.clients.create({
          user: {
            firstName: buyerName,
            lastName: buyerName,
            email: `client-${registrationNo}@email.com`,
          },
          // A client created mid-import gets the profile being imported
          // against, so the NTN it was created for resolves on the next pass.
          companyProfiles: [
            {
              companyName: buyerName,
              ntn: registrationNo,
              integrationType,
            },
          ],
        });
        company = await this.companyInformation.findByNtnForIntegration(
          registrationNo,
          integrationType,
        );
      } catch (error) {
        this.logger.error(
          `Failed to create client for NTN ${registrationNo}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    if (!company || company.tenantId !== tenantId) return null;
    return company.userId;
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
