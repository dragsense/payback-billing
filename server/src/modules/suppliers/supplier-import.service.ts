import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EDataImportFieldType,
  EBackupType,
  EDataImportType,
  ESupplierFilerStatus,
  ESupplierStatus,
  ESupplierType,
  createSupplierSchema,
  updateSupplierSchema,
  type ISupplier,
} from "@payback-billing/contracts";
import {
  DataImportRegistry,
  ImportSkipped,
  type TImportContext,
  type TImportFieldDef,
  type TImportOutcome,
  type TImportRow,
} from "../data-imports";
import { SuppliersService } from "./suppliers.service";

const { NUMBER, BOOLEAN } = EDataImportFieldType;
const oneOf = (values: object) => Object.values(values).join(" / ");

const FIELDS: TImportFieldDef[] = [
  { key: "name", label: "Name", required: true, example: "Al-Noor Traders", aliases: ["supplier", "supplier name", "vendor", "vendor name"] },
  { key: "code", label: "Code", hint: "Blank takes the next supplier number", aliases: ["supplier code", "vendor code"] },
  { key: "type", label: "Type", hint: oneOf(ESupplierType), example: ESupplierType.LOCAL_VENDOR },
  { key: "status", label: "Status", hint: oneOf(ESupplierStatus), example: ESupplierStatus.ACTIVE },
  { key: "contactPerson", label: "Contact person", aliases: ["contact"] },
  { key: "phone", label: "Phone", example: "03001234567", aliases: ["mobile", "phone number"] },
  { key: "phoneAlt", label: "Other phone" },
  { key: "email", label: "Email", example: "accounts@alnoor.pk" },
  { key: "address", label: "Address" },
  { key: "city", label: "City", example: "Lahore" },
  { key: "province", label: "Province", example: "Punjab" },
  { key: "ntn", label: "NTN" },
  { key: "cnic", label: "CNIC" },
  { key: "strn", label: "STRN" },
  { key: "isSalesTaxRegistered", label: "Sales tax registered", type: BOOLEAN, hint: "yes / no" },
  { key: "filerStatus", label: "Filer (ATL) status", hint: oneOf(ESupplierFilerStatus) },
  { key: "paymentTermsDays", label: "Payment terms (days)", type: NUMBER, example: "30", aliases: ["payment terms", "credit days"] },
  { key: "creditLimit", label: "Credit limit", type: NUMBER },
  { key: "currency", label: "Currency", example: "PKR" },
  { key: "bankName", label: "Bank name" },
  { key: "accountTitle", label: "Account title" },
  { key: "iban", label: "IBAN" },
  { key: "openingBalance", label: "Opening balance", type: NUMBER },
];

/** Choice columns are matched whatever their case: "local vendor" is fine. */
const CHOICES = ["type", "status", "filerStatus", "currency"];

function clean(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === null) continue;
    out[key] =
      CHOICES.includes(key) && typeof value === "string"
        ? value.trim().toUpperCase().replace(/[\s-]+/g, "_")
        : value;
  }
  return out;
}

/** Suppliers in and out of a sheet — registered with the shared importer. */
@Injectable()
export class SupplierImportService implements OnModuleInit {
  constructor(
    private readonly registry: DataImportRegistry,
    private readonly suppliers: SuppliersService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      type: EDataImportType.SUPPLIERS,
      noun: "suppliers",
      fields: FIELDS,
      options: [
        {
          key: "updateExisting",
          label: "Update suppliers that already exist",
          hint: "Rows are matched to a supplier by code. Left off, a row whose code exists is skipped.",
          default: false,
        },
      ],
      importRecord: (rows, context) => this.importRecord(rows[0], context),
      backup: {
        type: EBackupType.SUPPLIERS,
        title: "Suppliers backup",
        count: async () => (await this.suppliers.list({ page: 1, limit: 1 })).total,
        rows: () => this.exportRows(),
      },
    });
  }

  private async importRecord(
    row: TImportRow,
    context: TImportContext,
  ): Promise<TImportOutcome> {
    const values = clean(row.values);
    const code = typeof values.code === "string" ? values.code : null;
    const existing = code ? await this.suppliers.findByCode(code) : null;

    if (existing) {
      if (!context.options.updateExisting) {
        throw new ImportSkipped(`A supplier with code "${code}" already exists`);
      }
      await this.suppliers.update(
        existing.id,
        updateSupplierSchema.parse(values),
      );
      return "updated";
    }

    await this.suppliers.create(createSupplierSchema.parse(values));
    return "created";
  }

  private async exportRows(): Promise<Record<string, unknown>[]> {
    const rows: ISupplier[] = [];
    for (let page = 1; ; page += 1) {
      const result = await this.suppliers.list({ page, limit: 100 });
      rows.push(...result.data);
      if (!result.hasNextPage) break;
    }
    return rows.map((supplier) =>
      Object.fromEntries(
        FIELDS.map((field) => [
          field.key,
          (supplier as unknown as Record<string, unknown>)[field.key] ?? null,
        ]),
      ),
    );
  }
}
