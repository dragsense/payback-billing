import { Injectable, Logger } from "@nestjs/common";
import {
  EPermissionAction,
  EResource,
  ESearchModule,
  type IGlobalSearchResponse,
  type IGlobalSearchResultItem,
  type TGlobalSearchQuery,
} from "@payback-billing/contracts";
import { PermissionsService, permissionNamesAllow } from "../../common/roles";
import type { UserEntity } from "../../common/base";
import { BusinessService } from "../business";
import { ClientsService } from "../clients";
import { StaffService } from "../staff";
import { SubscriptionsService } from "../subscriptions";
import { BillingsService } from "../billings";
import { ClientSubscriptionsService } from "../client-subscriptions";

const MIN_QUERY_LENGTH = 2;

function emptyResults(): IGlobalSearchResponse["results"] {
  return {
    [ESearchModule.BUSINESS]: [],
    [ESearchModule.CLIENTS]: [],
    [ESearchModule.STAFF]: [],
    [ESearchModule.SUBSCRIPTIONS]: [],
    [ESearchModule.BILLINGS]: [],
    [ESearchModule.CLIENT_SUBSCRIPTIONS]: [],
  };
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    private readonly permissions: PermissionsService,
    private readonly business: BusinessService,
    private readonly clients: ClientsService,
    private readonly staff: StaffService,
    private readonly subscriptions: SubscriptionsService,
    private readonly billings: BillingsService,
    private readonly clientSubscriptions: ClientSubscriptionsService,
  ) {}

  async search(
    user: UserEntity,
    query: TGlobalSearchQuery,
  ): Promise<IGlobalSearchResponse> {
    const q = query.q.trim();
    if (q.length < MIN_QUERY_LENGTH) {
      return { query: q, results: emptyResults() };
    }

    const names = await this.permissions.resolveForUser(user);
    const allow = (resource: EResource) =>
      permissionNamesAllow(names, resource, EPermissionAction.READ);

    const [business, clients, staff, subscriptions, billings, clientSubscriptions] =
      await Promise.all([
        this.runModule(ESearchModule.BUSINESS, allow(EResource.BUSINESS), () =>
          this.business
            .list({ page: 1, limit: query.limit, search: q })
            .then((page) =>
              page.data.map((row) => ({
                id: row.id,
                title: row.name,
                subtitle: row.subdomain ?? null,
              })),
            ),
        ),
        this.runModule(ESearchModule.CLIENTS, allow(EResource.CLIENTS), () =>
          this.clients
            .list({ page: 1, limit: query.limit, search: q })
            .then((page) =>
              page.data.map((row) => ({
                id: row.id,
                title: row.user?.fullName || row.user?.email || row.id,
                subtitle: row.user?.email ?? null,
              })),
            ),
        ),
        this.runModule(ESearchModule.STAFF, allow(EResource.STAFF), () =>
          this.staff
            .list({ page: 1, limit: query.limit, search: q })
            .then((page) =>
              page.data.map((row) => ({
                id: row.id,
                title: row.user?.fullName || row.user?.email || row.id,
                subtitle: row.specialization ?? row.user?.email ?? null,
              })),
            ),
        ),
        this.runModule(
          ESearchModule.SUBSCRIPTIONS,
          allow(EResource.SUBSCRIPTIONS),
          () =>
            this.subscriptions
              .list({ page: 1, limit: query.limit, search: q })
              .then((page) =>
                page.data.map((row) => ({
                  id: row.id,
                  title: row.title,
                  subtitle: row.description ?? null,
                })),
              ),
        ),
        this.runModule(ESearchModule.BILLINGS, allow(EResource.BILLINGS), () =>
          this.billings
            .list({ page: 1, limit: query.limit, search: q })
            .then((page) =>
              page.data.map((row) => ({
                id: row.id,
                title: row.invoiceRef || row.title,
                subtitle: row.invoiceRef ? row.title : null,
              })),
            ),
        ),
        this.runModule(
          ESearchModule.CLIENT_SUBSCRIPTIONS,
          allow(EResource.CLIENT_SUBSCRIPTIONS),
          () =>
            this.clientSubscriptions
              .list({ page: 1, limit: query.limit, search: q })
              .then((page) =>
                page.data.map((row) => ({
                  id: row.id,
                  title:
                    row.client?.user?.fullName ||
                    row.client?.user?.email ||
                    row.id,
                  subtitle: row.clientSubscription?.title ?? null,
                  meta: { clientId: row.clientId },
                })),
              ),
        ),
      ]);

    return {
      query: q,
      results: {
        [ESearchModule.BUSINESS]: business,
        [ESearchModule.CLIENTS]: clients,
        [ESearchModule.STAFF]: staff,
        [ESearchModule.SUBSCRIPTIONS]: subscriptions,
        [ESearchModule.BILLINGS]: billings,
        [ESearchModule.CLIENT_SUBSCRIPTIONS]: clientSubscriptions,
      },
    };
  }

  /** Skips the query entirely when unauthorized; isolates one module's failure from the rest. */
  private async runModule(
    module: ESearchModule,
    allowed: boolean,
    run: () => Promise<IGlobalSearchResultItem[]>,
  ): Promise<IGlobalSearchResultItem[]> {
    if (!allowed) return [];
    try {
      return await run();
    } catch (error) {
      this.logger.warn(
        `Search module "${module}" failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return [];
    }
  }
}
