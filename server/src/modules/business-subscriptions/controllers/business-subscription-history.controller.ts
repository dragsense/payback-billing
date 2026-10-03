import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  businessSubscriptionHistoryListQuerySchema,
  type IBusinessSubscriptionHistory,
  type IPaginatedResponse,
  type TBusinessSubscriptionHistoryListQuery,
} from "@payback-billing/contracts";
import { RequirePermissions, SkipBusinessAccess } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { BusinessSubscriptionHistoryService } from "../services/business-subscription-history.service";

@ApiTags("Business Subscription History")
@ApiBearerAuth("access-token")
@Controller("business-subscription-history")
@SkipBusinessAccess()
export class BusinessSubscriptionHistoryController {
  constructor(private readonly history: BusinessSubscriptionHistoryService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BUSINESS_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(businessSubscriptionHistoryListQuerySchema))
    query: TBusinessSubscriptionHistoryListQuery,
  ): Promise<IPaginatedResponse<IBusinessSubscriptionHistory>> {
    return this.history.list(query);
  }
}
