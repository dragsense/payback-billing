import { Injectable, OnModuleInit } from "@nestjs/common";
import {
  EPermissionAction,
  EResource,
  filtersFromListSchema,
  inputTaxRecordListQuerySchema,
  type IInputTaxRecord,
  type IPaginatedResponse,
  type TInputTaxRecordListQuery,
  type TUpdateInputTaxRecordData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { InputTaxRecordEntity } from "./entities";

export const INPUT_TAX_RECORD_QUERY: EntityQueryConfig = {
  alias: "inputTaxRecord",
  searchable: ["supplierInvoiceNo", "supplierNtn", "supplierStrn"],
  sortable: ["createdAt", "taxPeriod", "supplierInvoiceDate", "salesTaxAmount"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(inputTaxRecordListQuerySchema),
};

/**
 * The input tax register. Its lines are written by posting a purchase invoice
 * (and removed by cancelling one) — here they are read, and marked as claimed
 * or matched with the tax authority.
 */
@Injectable()
export class InputTaxRecordsService implements OnModuleInit {
  private readonly entity: IBoundEntityService<InputTaxRecordEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      InputTaxRecordEntity,
      INPUT_TAX_RECORD_QUERY,
    );
  }

  async onModuleInit() {
    // A line cannot be added or removed by hand — only read and marked.
    await this.permissions.ensureResource(EResource.INPUT_TAX, {
      actions: [EPermissionAction.READ, EPermissionAction.UPDATE],
    });
    ActivityLogRegistry.register({
      module: "input-tax-records",
      endpoints: ["/api/input-tax-records"],
      methods: ["PATCH"],
    });
  }

  list(
    query: TInputTaxRecordListQuery,
  ): Promise<IPaginatedResponse<IInputTaxRecord>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IInputTaxRecord>>;
  }

  /** The register's totals, over the lines its filters match. */
  stats(query: TInputTaxRecordListQuery) {
    const sum = (expression: string) => `COALESCE(SUM(${expression}), 0)`;
    return this.entity.stats(
      query,
      {
        value: sum(`"inputTaxRecord"."value"`),
        salesTax: sum(`"inputTaxRecord"."salesTaxAmount"`),
        furtherTax: sum(`"inputTaxRecord"."furtherTaxAmount"`),
        claimedTax: sum(
          `CASE WHEN "inputTaxRecord"."isClaimed" THEN "inputTaxRecord"."salesTaxAmount" ELSE 0 END`,
        ),
        unmatched: countWhere(
          `"inputTaxRecord"."isMatchedWithTaxAuthority" = false`,
        ),
      },
      { access: [] },
    );
  }

  async update(
    id: string,
    input: TUpdateInputTaxRecordData,
  ): Promise<IInputTaxRecord> {
    await this.entity.require(id, { access: [] });
    return this.entity.update(id, { ...input }, undefined, {
      access: [],
    }) as Promise<IInputTaxRecord>;
  }
}
