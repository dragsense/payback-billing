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
  type IReportPartyOptions,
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
 * How many rows a report shows on screen. A longer one is cut here and says
 * so; its file — which has everything — is what a long report is for.
 */
export const SCREEN_ROWS = 1000;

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

  /**
   * Who a group's reports can be narrowed to: the clients behind the
   * business's customers for sales, its staff for the staff reports.
   */
  async partyOptions(group: EReportGroup): Promise<IReportPartyOptions> {
    const tenantId = RequestContext.get("tenantId") ?? null;
    const manager = this.entityService.getManager(ProductEntity);
    const name = `COALESCE(NULLIF(u."fullName", ''), TRIM(u."firstName" || ' ' || u."lastName"))`;

    const clients: IReportPartyOptions["clients"] =
      group === EReportGroup.SALES
        ? await manager.query(
            `SELECT DISTINCT u."id", ${name} AS "name"
             FROM "companies" c
             JOIN "users" u ON u."id" = c."userId"
             WHERE c."tenantId" IS NOT DISTINCT FROM $1 AND c."deletedAt" IS NULL
             ORDER BY 2 ASC`,
            [tenantId],
          )
        : [];
    const staff: IReportPartyOptions["staff"] =
      group === EReportGroup.STAFF
        ? await manager.query(
            `SELECT s."id", ${name} AS "name"
             FROM "staff" s
             JOIN "users" u ON u."id" = s."userId"
             WHERE s."tenantId" IS NOT DISTINCT FROM $1 AND s."deletedAt" IS NULL
             ORDER BY 2 ASC`,
            [tenantId],
          )
        : [];
    return { clients, staff };
  }

  async run(
    report: EInventoryReport,
    query: TInventoryReportQuery,
    /** The page asking — a report is only served from its own group's page. */
    group: EReportGroup,
    /**
     * `limit`: the most rows to return — the screen's cap by default, a
     * direct download's cap, or `null` for every row (a background export).
     */
    options: { limit?: number | null } = {},
  ): Promise<IInventoryReport> {
    const { definition, canViewCost } = await this.authorise(report, group);
    const limit = options.limit === undefined ? SCREEN_ROWS : options.limit;

    // One row past the limit is enough to know there is more.
    const raw = await this.rows(definition, query, limit === null ? null : limit + 1);
    const truncated = limit !== null && raw.length > limit;
    const built = buildReport(definition, truncated ? raw.slice(0, limit) : raw, {
      canViewCost,
      baseCurrency: BASE_CURRENCY,
      generatedOn: today(),
    });
    if (!truncated) return built;
    return {
      ...built,
      truncated: true,
      rowCount: await this.countRows(definition, query),
      // Totals over part of a report would read as totals of all of it.
      totals: null,
    };
  }

  /** How many rows a report has for these filters, and what it is called. */
  async count(
    report: EInventoryReport,
    query: TInventoryReportQuery,
    group: EReportGroup,
  ): Promise<{ rowCount: number; title: string }> {
    const { definition } = await this.authorise(report, group);
    return {
      rowCount: await this.countRows(definition, query),
      title: definition.title,
    };
  }

  /**
   * The report, if this page serves it and the signed-in user may read it —
   * the checks every way of reading a report goes through.
   */
  private async authorise(
    report: EInventoryReport,
    group: EReportGroup,
  ): Promise<{ definition: TReportDefinition; canViewCost: boolean }> {
    const definition = this.definition(report);
    if (definition.group !== group) {
      throw new NotFoundException("Report not found");
    }
    // Sales and staff reports read tables every business has; the rest need
    // the stock module switched on.
    if (group === EReportGroup.INVENTORY) {
      await this.inventorySettings.requireEnabled();
    }
    const canViewCost = await this.canViewCost();
    if (definition.needsCost && !canViewCost) {
      throw new ForbiddenException(
        "This report shows what stock cost — it needs the permission to view cost",
      );
    }
    return { definition, canViewCost };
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
    /** The most rows to fetch; `null` or left out is all of them. */
    limit: number | null = null,
  ): Promise<Record<string, unknown>[]> {
    const { sql, values } = definition.query(this.params(query));
    return this.entityService
      .getManager(ProductEntity)
      .query(
        limit === null
          ? sql
          : `SELECT * FROM (${sql}) report_rows LIMIT ${Math.trunc(limit)}`,
        values,
      );
  }

  private async countRows(
    definition: TReportDefinition,
    query: TInventoryReportQuery,
  ): Promise<number> {
    const { sql, values } = definition.query(this.params(query));
    const [row]: { count: string }[] = await this.entityService
      .getManager(ProductEntity)
      .query(`SELECT COUNT(*) AS "count" FROM (${sql}) report_rows`, values);
    return Number(row?.count ?? 0);
  }

  private params(query: TInventoryReportQuery): TReportParams {
    return {
      tenantId: RequestContext.get("tenantId") ?? null,
      from: query.from ? new Date(`${query.from}T00:00:00.000Z`) : null,
      to: query.to ? new Date(`${query.to}T23:59:59.999Z`) : null,
      warehouseId: query.warehouseId ?? null,
      supplierId: query.supplierId ?? null,
      productId: query.productId ?? null,
      clientId: query.clientId ?? null,
      staffId: query.staffId ?? null,
      currency: query.currency ?? null,
      days: query.days ?? null,
    };
  }

  /** Whether the signed-in user holds `products:view_cost`. */
  private canViewCost(): Promise<boolean> {
    return this.inventorySettings.canViewCost();
  }
}
