import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  BASE_CURRENCY,
  EInventoryReport,
  EPermissionAction,
  EReportGroup,
  EResource,
  type IInventoryReport,
  type IInventoryReportInfo,
  type TCreateReorderPurchaseOrdersData,
  type TCreateReorderPurchaseOrdersResponse,
  type TInventoryReportQuery,
} from "@payback-billing/contracts";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
import { InventorySettingsService } from "../inventory-settings";
import { ProductEntity } from "../products";
import { PurchaseOrdersService } from "../purchase-orders";
import { REPORTS, REPORT_BY_KEY } from "./lib/report-definitions";
import {
  buildReport,
  type TReportDefinition,
  type TReportParams,
} from "./lib/report-table";

const today = () => new Date().toISOString().slice(0, 10);

/**
 * The purchasing and stock reports. Each is one read-only query over the
 * documents and the ledger — nothing is stored for a report, so it cannot
 * disagree with what it reports on.
 */
@Injectable()
export class InventoryReportsService implements OnModuleInit {
  private readonly logger = new Logger(InventoryReportsService.name);

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly purchaseOrders: PurchaseOrdersService,
  ) {}

  async onModuleInit() {
    // Reports only — there is nothing to create or edit.
    await this.permissions.ensureResource(EResource.INVENTORY_REPORTS, {
      actions: [EPermissionAction.READ],
    });
  }

  /** The reports of one group that the signed-in user may open. */
  async list(group: EReportGroup): Promise<IInventoryReportInfo[]> {
    const canViewCost = await this.canViewCost();
    return REPORTS.filter(
      (report) =>
        report.group === group && (canViewCost || !report.needsCost),
    ).map(
      ({ report, title, usesFilters, needsCost }) => ({
        report,
        group,
        title,
        usesFilters,
        needsCost,
      }),
    );
  }

  async run(
    report: EInventoryReport,
    query: TInventoryReportQuery,
    /** The page asking — a report is only served from its own group's page. */
    group: EReportGroup,
  ): Promise<IInventoryReport> {
    const definition = this.definition(report);
    if (definition.group !== group) {
      throw new NotFoundException("Report not found");
    }
    // Sales reports read the billings, which every business has; the rest
    // need the stock module switched on.
    if (group === EReportGroup.INVENTORY) {
      await this.inventorySettings.requireEnabled();
    }
    const canViewCost = await this.canViewCost();
    if (definition.needsCost && !canViewCost) {
      throw new ForbiddenException(
        "This report shows what stock cost — it needs the permission to view cost",
      );
    }
    return buildReport(definition, await this.rows(definition, query), {
      canViewCost,
      baseCurrency: BASE_CURRENCY,
      generatedOn: today(),
    });
  }

  /**
   * Raises a draft purchase order per supplier from the reorder report: each
   * suggested product at its suggested quantity and last rate. They are
   * drafts — nothing is ordered until someone reviews and approves them.
   */
  async createReorderOrders(
    input: TCreateReorderPurchaseOrdersData,
  ): Promise<TCreateReorderPurchaseOrdersResponse> {
    await this.inventorySettings.requireEnabled();
    const wanted = input.productIds?.length ? new Set(input.productIds) : null;
    const suggestions = (
      await this.rows(this.definition(EInventoryReport.REORDER), {})
    ).filter(
      (row) =>
        (!wanted || wanted.has(String(row.productId))) &&
        Number(row.suggestedQty) > 0,
    );

    const bySupplier = new Map<string, typeof suggestions>();
    let skipped = 0;
    for (const row of suggestions) {
      // Nobody is linked to the product, so there is nobody to order it from.
      if (!row.supplierId) {
        skipped += 1;
        continue;
      }
      const key = String(row.supplierId);
      bySupplier.set(key, [...(bySupplier.get(key) ?? []), row]);
    }

    const purchaseOrderIds: string[] = [];
    for (const [supplierId, rows] of bySupplier) {
      const created = await this.purchaseOrders.create({
        supplierId,
        warehouseId: input.warehouseId ?? null,
        // Rates come from stock records, which are in the base currency.
        currency: BASE_CURRENCY,
        notes: "Raised from the reorder report",
        items: rows.map((row) => ({
          productId: String(row.productId),
          quantity: Number(row.suggestedQty),
          unitCost: Number(row.lastRate ?? 0),
          discountPercent: 0,
          taxRate: 0,
        })),
      });
      purchaseOrderIds.push(created.id);
    }

    this.logger.log(
      `Reorder: ${purchaseOrderIds.length} draft purchase orders raised`,
    );
    return {
      message:
        purchaseOrderIds.length > 0
          ? `${purchaseOrderIds.length} draft purchase order(s) raised — review and approve them under Purchase orders`
          : "Nothing to order — no suggested product has a supplier linked to it",
      purchaseOrderIds,
      skipped,
    };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private definition(report: EInventoryReport): TReportDefinition {
    const definition = REPORT_BY_KEY.get(report);
    if (!definition) throw new NotFoundException("Report not found");
    return definition;
  }

  private rows(
    definition: TReportDefinition,
    query: TInventoryReportQuery,
  ): Promise<Record<string, unknown>[]> {
    const params: TReportParams = {
      tenantId: RequestContext.get("tenantId") ?? null,
      from: query.from ? new Date(`${query.from}T00:00:00.000Z`) : null,
      to: query.to ? new Date(`${query.to}T23:59:59.999Z`) : null,
      warehouseId: query.warehouseId ?? null,
      supplierId: query.supplierId ?? null,
      productId: query.productId ?? null,
      days: query.days ?? null,
    };
    const { sql, values } = definition.query(params);
    return this.entityService.getManager(ProductEntity).query(sql, values);
  }

  /** Whether the signed-in user holds `products:view_cost`. */
  private canViewCost(): Promise<boolean> {
    return this.inventorySettings.canViewCost();
  }
}
