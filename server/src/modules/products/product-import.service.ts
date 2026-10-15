import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EDataImportFieldType,
  EBackupType,
  EDataImportType,
  createProductSchema,
  updateProductSchema,
  type IProduct,
} from "@payback-billing/contracts";
import {
  DataImportRegistry,
  ImportSkipped,
  type TImportFieldDef,
  type TImportOutcome,
  type TImportRow,
  type TImportContext,
} from "../data-imports";
import { ProductCategoriesService } from "./product-categories.service";
import { ProductsService } from "./products.service";

const { NUMBER, BOOLEAN } = EDataImportFieldType;

/**
 * The product columns a sheet can fill. Stock on hand is not one of them:
 * quantities enter through opening stock and purchases, which keep the ledger.
 */
const FIELDS: TImportFieldDef[] = [
  { key: "name", label: "Name", required: true, example: "Basmati Rice 5kg", aliases: ["product", "product name", "item", "item name"] },
  { key: "sku", label: "SKU", example: "RICE-5KG", aliases: ["code", "item code", "product code", "barcode"] },
  { key: "description", label: "Description" },
  { key: "category", label: "Category", example: "Grocery" },
  { key: "unit", label: "Unit", example: "pcs", aliases: ["uom", "base unit"] },
  { key: "purchaseUnit", label: "Purchase unit", example: "carton" },
  { key: "saleUnit", label: "Sale unit", example: "pcs" },
  { key: "costPrice", label: "Cost price", type: NUMBER, example: "1450", aliases: ["cost", "purchase price"] },
  { key: "unitPrice", label: "Unit price", type: NUMBER, example: "1650", aliases: ["price", "sale price", "selling price", "rate"] },
  { key: "minSalePrice", label: "Minimum sale price", type: NUMBER },
  { key: "reorderLevel", label: "Reorder level", type: NUMBER, example: "20" },
  { key: "reorderQty", label: "Reorder quantity", type: NUMBER, example: "100" },
  { key: "minStock", label: "Minimum stock", type: NUMBER },
  { key: "maxStock", label: "Maximum stock", type: NUMBER },
  { key: "weight", label: "Weight per unit (kg)", type: NUMBER, example: "5", aliases: ["weight"] },
  { key: "isActive", label: "Active", type: BOOLEAN, hint: "yes / no", example: "yes", aliases: ["status"] },
  { key: "trackInventory", label: "Track inventory", type: BOOLEAN, hint: "yes / no — no for a service", example: "yes" },
];

/** Leaves out the cells the sheet left blank, so a default — or the value a
 *  product already has — stands. */
const filled = (values: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== null),
  );

/** Products in and out of a sheet — registered with the shared importer. */
@Injectable()
export class ProductImportService implements OnModuleInit {
  constructor(
    private readonly registry: DataImportRegistry,
    private readonly products: ProductsService,
    private readonly categories: ProductCategoriesService,
  ) {}

  onModuleInit(): void {
    this.registry.register({
      type: EDataImportType.PRODUCTS,
      noun: "products",
      fields: FIELDS,
      options: [
        {
          key: "updateExisting",
          label: "Update products that already exist",
          hint: "Rows are matched to a product by SKU. Left off, a row whose SKU exists is skipped.",
          default: false,
        },
      ],
      importRecord: (rows, context) => this.importRecord(rows[0], context),
      backup: {
        type: EBackupType.PRODUCTS,
        title: "Products backup",
        count: async () => (await this.products.list({ page: 1, limit: 1 })).total,
        rows: () => this.exportRows(),
      },
    });
  }

  private async importRecord(
    row: TImportRow,
    context: TImportContext,
  ): Promise<TImportOutcome> {
    const values = filled(row.values);
    const productValues = { ...values };
    if (productValues.category !== undefined) {
      const categoryName =
        typeof productValues.category === "string"
          ? productValues.category
          : null;
      const category = await this.categories.ensure(categoryName);
      delete productValues.category;
      productValues.categoryId = category?.id ?? null;
    }
    const sku = typeof values.sku === "string" ? values.sku : null;
    const existing = sku ? await this.products.findBySku(sku) : null;

    if (existing) {
      if (!context.options.updateExisting) {
        throw new ImportSkipped(`A product with SKU "${sku}" already exists`);
      }
      // Only what the sheet filled in changes; the rest of the product stays.
      await this.products.update(
        existing.id,
        updateProductSchema.parse(productValues),
      );
      return "updated";
    }

    await this.products.create(createProductSchema.parse(productValues));
    return "created";
  }

  private async exportRows(): Promise<Record<string, unknown>[]> {
    const rows: IProduct[] = [];
    for (let page = 1; ; page += 1) {
      const result = await this.products.list({ page, limit: 100 });
      rows.push(...result.data);
      if (!result.hasNextPage) break;
    }
    return rows.map((product) =>
      Object.fromEntries(
        FIELDS.map((field) => [
          field.key,
          field.key === "category"
            ? product.productCategory?.name ?? null
            : (product as unknown as Record<string, unknown>)[field.key] ?? null,
        ]),
      ),
    );
  }
}
