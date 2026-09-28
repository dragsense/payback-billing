import type {
  ILookupValue,
  IMessageResponse,
  IPaginatedResponse,
  TCreateLookupValueData,
  TCreateLookupValueResponse,
  TCreateRateData,
  TCreateSaleTypeData,
  TLookupListQuery,
  TUpdateLookupValueData,
  TUpdateProvinceData,
  TUpdateRateData,
  TUpdateSaleTypeData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";
import type { LookupKind } from "./kinds";

class LookupCatalogService extends BaseService<
  ILookupValue,
  TCreateLookupValueData | TCreateRateData | TCreateSaleTypeData
> {
  constructor(apiPath: string) {
    super(apiPath);
  }

  list(query: Partial<TLookupListQuery> = {}) {
    const { page = 1, limit = 50, ...rest } = query;
    return this.get<ILookupValue>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<ILookupValue>>;
  }

  create(
    body: TCreateLookupValueData | TCreateRateData | TCreateSaleTypeData,
  ) {
    return this.post(body) as Promise<TCreateLookupValueResponse>;
  }

  /** PATCH is partial: only the keys passed are written. */
  update(
    id: string,
    body:
      | TUpdateLookupValueData
      | TUpdateRateData
      | TUpdateSaleTypeData
      | TUpdateProvinceData,
  ) {
    return this.patch<TCreateLookupValueResponse>(
      body as never,
      undefined,
      `/${id}`,
    );
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

const catalogs: Record<LookupKind, LookupCatalogService> = {
  "hs-codes": new LookupCatalogService("/hs-codes"),
  rates: new LookupCatalogService("/rates"),
  "item-nos": new LookupCatalogService("/item-nos"),
  sros: new LookupCatalogService("/sros"),
  uoms: new LookupCatalogService("/uoms"),
  "sale-types": new LookupCatalogService("/sale-types"),
  countries: new LookupCatalogService("/countries"),
  provinces: new LookupCatalogService("/provinces"),
};

export function lookupsService(kind: LookupKind) {
  return catalogs[kind];
}

export function isLookupKind(value: unknown): value is LookupKind {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(catalogs, value)
  );
}
