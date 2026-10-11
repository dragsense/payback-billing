import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  ESubscriptionFeatures,
  cancelLandedCostSchema,
  createLandedCostSchema,
  landedCostListQuerySchema,
  updateLandedCostSchema,
  type ILandedCost,
  type ILandedCostTarget,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCancelLandedCostData,
  type TCreateLandedCostData,
  type TCreateLandedCostResponse,
  type TLandedCostListQuery,
  type TUpdateLandedCostData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { LandedCostsService } from "./landed-costs.service";

const permission = (action: EPermissionAction | EPermissionExtraAction) => ({
  resource: EResource.LANDED_COSTS,
  action,
});

@ApiTags("Landed costs")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("landed-costs")
export class LandedCostsController {
  constructor(private readonly landedCosts: LandedCostsService) {}

  @Get()
  @RequirePermissions(permission(EPermissionAction.READ))
  list(
    @Query(new ZodValidationPipe(landedCostListQuerySchema))
    query: TLandedCostListQuery,
  ): Promise<IPaginatedResponse<ILandedCost>> {
    return this.landedCosts.list(query);
  }

  @Get("stats")
  @RequirePermissions(permission(EPermissionAction.READ))
  stats(
    @Query(new ZodValidationPipe(landedCostListQuerySchema))
    query: TLandedCostListQuery,
  ): Promise<IListStats> {
    return this.landedCosts.stats(query);
  }

  /** What charges can be put on — declared before `:id` so it wins. */
  @Get("targets")
  @RequirePermissions(permission(EPermissionAction.READ))
  targets(): Promise<ILandedCostTarget[]> {
    return this.landedCosts.targets();
  }

  @Get(":id")
  @RequirePermissions(permission(EPermissionAction.READ))
  get(@Param("id", ParseUUIDPipe) id: string): Promise<ILandedCost> {
    return this.landedCosts.get(id);
  }

  @Post()
  @RequirePermissions(permission(EPermissionAction.CREATE))
  create(
    @Body(new ZodValidationPipe(createLandedCostSchema))
    body: TCreateLandedCostData,
  ): Promise<TCreateLandedCostResponse> {
    return this.landedCosts.create(body);
  }

  @Patch(":id")
  @RequirePermissions(permission(EPermissionAction.UPDATE))
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateLandedCostSchema))
    body: TUpdateLandedCostData,
  ): Promise<TCreateLandedCostResponse> {
    return this.landedCosts.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions(permission(EPermissionExtraAction.POST))
  post(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.landedCosts.post(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions(permission(EPermissionExtraAction.CANCEL))
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelLandedCostSchema))
    body: TCancelLandedCostData,
  ): Promise<IMessageResponse> {
    return this.landedCosts.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions(permission(EPermissionAction.DELETE))
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.landedCosts.remove(id);
  }
}
