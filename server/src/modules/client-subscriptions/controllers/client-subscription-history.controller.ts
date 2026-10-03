import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  clientSubscriptionHistoryListQuerySchema,
  type IClientSubscriptionHistory,
  type IPaginatedResponse,
  type TClientSubscriptionHistoryListQuery,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../../common/auth";
import { ZodValidationPipe } from "../../../common/validation";
import { ClientSubscriptionHistoryService } from "../services/client-subscription-history.service";

@ApiTags("Client Subscription History")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.CLIENTSUBSCRIPTION)
@Controller("client-subscription-history")
export class ClientSubscriptionHistoryController {
  constructor(private readonly history: ClientSubscriptionHistoryService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENT_SUBSCRIPTIONS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientSubscriptionHistoryListQuerySchema))
    query: TClientSubscriptionHistoryListQuery,
  ): Promise<IPaginatedResponse<IClientSubscriptionHistory>> {
    return this.history.list(query);
  }
}
