import type {
  ILandedCost,
  ILandedCostTarget,
  IMessageResponse,
  IPaginatedResponse,
  TCancelLandedCostData,
  TCreateLandedCostData,
  TCreateLandedCostResponse,
  TLandedCostListQuery,
  TUpdateLandedCostData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class LandedCostsService extends BaseService<
  ILandedCost,
  TCreateLandedCostData,
  TUpdateLandedCostData
> {
  constructor() {
    super("/landed-costs");
  }

  list(query: Partial<TLandedCostListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<ILandedCost>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<ILandedCost>>;
  }

  /** With its charges and, once posted, what each line was given. */
  getOne(id: string) {
    return this.getSingle<ILandedCost>(undefined, `/${id}`);
  }

  /** The posted receipts and bills charges can be put on. */
  targets() {
    return this.getAll<ILandedCostTarget>(undefined, "/targets");
  }

  create(body: TCreateLandedCostData) {
    return this.post(body) as Promise<TCreateLandedCostResponse>;
  }

  update(id: string, body: TUpdateLandedCostData) {
    return this.patch(
      body,
      undefined,
      `/${id}`,
    ) as Promise<TCreateLandedCostResponse>;
  }

  postDocument(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/post`);
  }

  cancel(id: string, body: TCancelLandedCostData) {
    return this.patch<IMessageResponse, TCancelLandedCostData>(
      body,
      undefined,
      `/${id}/cancel`,
    );
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const landedCostsService = new LandedCostsService();
