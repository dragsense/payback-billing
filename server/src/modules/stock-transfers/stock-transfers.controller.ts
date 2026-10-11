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
  cancelStockTransferSchema,
  createStockTransferSchema,
  dispatchStockTransferSchema,
  stockTransferListQuerySchema,
  updateStockTransferSchema,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type IStockTransfer,
  type TCancelStockTransferData,
  type TCreateStockTransferData,
  type TCreateStockTransferResponse,
  type TDispatchStockTransferData,
  type TStockTransferListQuery,
  type TUpdateStockTransferData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { StockTransfersService } from "./stock-transfers.service";

@ApiTags("Stock transfers")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
@Controller("stock-transfers")
export class StockTransfersController {
  constructor(private readonly transfers: StockTransfersService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(stockTransferListQuerySchema))
    query: TStockTransferListQuery,
  ): Promise<IPaginatedResponse<IStockTransfer>> {
    return this.transfers.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(stockTransferListQuerySchema))
    query: TStockTransferListQuery,
  ): Promise<IListStats> {
    return this.transfers.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IStockTransfer> {
    return this.transfers.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createStockTransferSchema))
    body: TCreateStockTransferData,
  ): Promise<TCreateStockTransferResponse> {
    return this.transfers.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStockTransferSchema))
    body: TUpdateStockTransferData,
  ): Promise<TCreateStockTransferResponse> {
    return this.transfers.update(id, body);
  }

  /** Sends the goods out — `post`, as on every stock document. */
  @Patch(":id/dispatch")
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionExtraAction.POST,
  })
  dispatch(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(dispatchStockTransferSchema))
    body: TDispatchStockTransferData,
  ): Promise<IMessageResponse> {
    return this.transfers.dispatch(id, body);
  }

  @Patch(":id/receive")
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionExtraAction.RECEIVE,
  })
  receive(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.transfers.receive(id);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelStockTransferSchema))
    body: TCancelStockTransferData,
  ): Promise<IMessageResponse> {
    return this.transfers.cancel(id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.STOCK_TRANSFERS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.transfers.remove(id);
  }
}
