import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EBillingType,
  ECompanyType,
  EDataImportFieldType,
  EDataImportType,
  ESubscriptionBillingCurrency,
  type TCreateBillingData,
} from "@payback-billing/contracts";
import { ClientsService } from "../../clients";
import { CompaniesService } from "../../companies";
import {
  DataImportRegistry,
  ImportSkipped,
  type TImportContext,
  type TImportFieldDef,
  type TImportOutcome,
  type TImportRow,
} from "../../data-imports";
import { BillingsService } from "../billings.service";

const { NUMBER, DATE } = EDataImportFieldType;

/**
 * The columns of a general billing sheet. Unlike the FBR template, nothing is
 * read by position: the user says which of their own columns feeds each of
 * these.
 */
const FIELDS: TImportFieldDef[] = [
  { key: "clientNtn", label: "Client NTN / CNIC", hint: "Matched to a client's company first", example: "1234567", aliases: ["ntn", "cnic", "registration no", "buyer ntn", "customer ntn"] },
  { key: "clientEmail", label: "Client email", example: "ahmed@example.com", aliases: ["email", "customer email", "buyer email"] },
  { key: "clientName", label: "Client / company name", example: "Khan Enterprises", aliases: ["client", "customer", "customer name", "client name", "company", "company name", "buyer", "buyer name", "name"] },
  { key: "invoiceNo", label: "Invoice number", hint: "Rows that share one become the lines of a single invoice. Blank takes the next number.", example: "INV-1001", aliases: ["invoice", "invoice no", "invoice #", "invoice ref", "bill no"] },
  { key: "documentNo", label: "Document / reference number", hint: "Your own reference. A row whose reference was already imported for the client is skipped.", aliases: ["document no", "reference", "reference no", "ref", "external ref"] },
  { key: "title", label: "Title", aliases: ["subject"] },
  { key: "issueDate", label: "Issue date", type: DATE, hint: "Blank is today", example: "2026-01-15", aliases: ["date", "invoice date", "bill date"] },
  { key: "dueDate", label: "Due date", type: DATE, hint: "Blank is 7 days after the issue date", example: "2026-01-22" },
  { key: "type", label: "Document type", hint: Object.values(EBillingType).join(" / "), example: EBillingType.SALE_INVOICE, aliases: ["doc type", "invoice type"] },
  { key: "currency", label: "Currency", hint: "Blank is PKR", example: "PKR" },
  { key: "itemDescription", label: "Item description", example: "Consulting — January", aliases: ["description", "item", "item name", "product", "particulars", "details"] },
  { key: "quantity", label: "Quantity", type: NUMBER, hint: "Blank is 1", example: "2", aliases: ["qty"] },
  { key: "unitPrice", label: "Unit price", type: NUMBER, required: true, example: "15000", aliases: ["price", "rate", "amount", "unit rate"] },
  { key: "taxRate", label: "Tax rate (%)", type: NUMBER, hint: "17 for 17%. Needs a tax integration enabled.", example: "0", aliases: ["tax", "tax rate", "gst", "sales tax rate", "tax %"] },
  { key: "notes", label: "Notes", aliases: ["remarks", "comments"] },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const text = (value: unknown) => (typeof value === "string" ? value : null);
const number = (value: unknown) => (typeof value === "number" ? value : null);

/** "sale invoice" → `Sale Invoice`; anything unknown is refused by name. */
function oneOf<T extends string>(
  options: Record<string, T>,
  value: string | null,
  label: string,
  fallback: T,
): T {
  if (!value) return fallback;
  const match = Object.values(options).find(
    (option) => option.toLowerCase() === value.trim().toLowerCase(),
  );
  if (!match) {
    throw new Error(
      `"${value}" is not a ${label} — use one of: ${Object.values(options).join(", ")}`,
    );
  }
  return match;
}

/**
 * The general billing import: any sheet of invoices, its columns mapped by
 * the user. The tax import (`BillingImportService`) stays as it is for the
 * FBR template; this one covers everything else, and nothing it creates is
 * filed with a tax authority.
 */
@Injectable()
export class BillingGeneralImportService implements OnModuleInit {
  private readonly logger = new Logger(BillingGeneralImportService.name);

  constructor(
    private readonly registry: DataImportRegistry,
    private readonly billings: BillingsService,
    private readonly companies: CompaniesService,
    private readonly clients: ClientsService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      type: EDataImportType.BILLINGS,
      noun: "billings",
      fields: FIELDS,
      options: [
        {
          key: "createClient",
          label: "Create a client when none matches",
          hint: "Needs the client's name, and an NTN or an email, on the row.",
          default: false,
        },
      ],
      groupBy: "invoiceNo",
      importRecord: (rows, context) => this.importRecord(rows, context),
    });
  }

  /** One invoice: its first row carries the header, every row a line. */
  private async importRecord(
    rows: TImportRow[],
    context: TImportContext,
  ): Promise<TImportOutcome> {
    const head = rows[0].values;
    const company = await this.resolveCompany(head, context);
    const documentNo = text(head.documentNo);

    if (documentNo) {
      const existing = await this.billings.findByExternalRef(
        documentNo,
        company.id,
      );
      if (existing) {
        throw new ImportSkipped(
          `A billing with reference "${documentNo}" already exists for ${company.companyName}`,
        );
      }
    }

    const invoiceNo = text(head.invoiceNo);
    const issueDate = head.issueDate instanceof Date ? head.issueDate : new Date();
    const dueDate =
      head.dueDate instanceof Date
        ? head.dueDate
        : new Date(issueDate.getTime() + WEEK_MS);
    const taxRate = number(head.taxRate) ?? 0;
    const title =
      text(head.title) ??
      `Invoice ${invoiceNo ?? documentNo ?? ""} — ${company.companyName}`
        .replace(/\s+/g, " ")
        .trim();

    const input: TCreateBillingData = {
      title: title.slice(0, 255),
      description: text(head.itemDescription),
      externalRef: documentNo,
      invoiceRef: invoiceNo,
      taxRate,
      issueDate,
      dueDate,
      type: oneOf(
        EBillingType,
        text(head.type),
        "document type",
        EBillingType.SALE_INVOICE,
      ),
      billingCurrency: oneOf(
        ESubscriptionBillingCurrency,
        text(head.currency),
        "currency",
        ESubscriptionBillingCurrency.PKR,
      ),
      notes: text(head.notes),
      companyId: company.id,
      // Never filed from here — a billing can be sent to an authority later.
      integrationTypes: [],
      lineItems: rows.map(({ values }) => ({
        description: (text(values.itemDescription) ?? title).slice(0, 500),
        quantity: number(values.quantity) ?? 1,
        unitPrice: number(values.unitPrice) ?? 0,
        isTaxable: (number(values.taxRate) ?? taxRate) > 0,
      })),
    };

    // An invoice number already in use gets the row number appended
    // (INV-001 → INV-001-7) rather than failing the invoice.
    await this.billings.create(input, {
      force: true,
      rowNumber: rows[0].rowNumber,
    });
    return "created";
  }

  /**
   * Who the invoice is for. A company the import was opened on wins; else the
   * row's NTN, then its email, then its name is looked up among this
   * business's clients — and, when asked to, a client is created.
   */
  private async resolveCompany(
    head: Record<string, unknown>,
    context: TImportContext,
  ) {
    const pinnedId = text(context.options.companyId);
    if (pinnedId) {
      const pinned = await this.companies.findById(pinnedId);
      if (!pinned || pinned.type !== ECompanyType.BUYER) {
        throw new Error("The company this import was opened for was not found");
      }
      return pinned;
    }

    const ntn = text(head.clientNtn)?.replace(/-/g, "").toUpperCase() ?? null;
    const email = text(head.clientEmail);
    const name = text(head.clientName);
    if (!ntn && !email && !name) {
      throw new Error(
        "The row names no client — map the NTN, email or name column",
      );
    }

    const find = async () =>
      (ntn ? await this.companies.findBuyerByNtn(ntn, context.tenantId) : null) ??
      (await this.companies.findBuyerByContact({ email, name }, context.tenantId));

    let company = await find();
    if (!company && context.options.createClient === true) {
      if (!name || !(ntn || email)) {
        throw new Error(
          "No client matches, and one can't be created without a name and an NTN or email",
        );
      }
      // One name column: its last word is the last name, the rest the first.
      const words = name.trim().split(/\s+/);
      const lastName = words[words.length - 1];
      await this.clients.create({
        user: {
          mode: "new",
          firstName: words.slice(0, -1).join(" ") || lastName,
          lastName,
          email: email ?? `client-${ntn}@email.com`,
        },
        company: { companyName: name, ntn },
      });
      company = await find();
      this.logger.log(`Import created client "${name}"`);
    }
    if (!company) {
      throw new Error(
        `No client matches ${[ntn && `NTN ${ntn}`, email, name].filter(Boolean).join(" / ")}`,
      );
    }
    return company;
  }
}
