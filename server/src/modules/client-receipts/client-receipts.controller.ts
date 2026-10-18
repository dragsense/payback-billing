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
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import {
  EUserLevels,
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  allocateClientReceiptSchema,
  cancelClientReceiptSchema,
  clientAdvancesQuerySchema,
  clientReceiptCollectedQuerySchema,
  clientReceiptListQuerySchema,
  createClientReceiptSchema,
  refundClientReceiptSchema,
  updateClientReceiptSchema,
  type IClientReceipt,
  type IClientReceiptCollectedSummary,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TAllocateClientReceiptData,
  type TCancelClientReceiptData,
  type TClientAdvancesQuery,
  type TClientReceiptCollectedQuery,
  type TClientReceiptListQuery,
  type TCreateClientReceiptData,
  type TCreateClientReceiptResponse,
  type TRefundClientReceiptData,
  type TUpdateClientReceiptData,
} from "@payback-billing/contracts";
import { RequirePermissions , RequireUserLevels } from "../../common/auth";
import { sendPrintHtml } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { RequestContext } from "../../common/context";
import { ClientReceiptsService } from "./client-receipts.service";

@ApiTags("Client receipts")
@ApiBearerAuth("access-token")
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("client-receipts")
export class ClientReceiptsController {
  constructor(private readonly receipts: ClientReceiptsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(clientReceiptListQuerySchema))
    query: TClientReceiptListQuery,
  ): Promise<IPaginatedResponse<IClientReceipt>> {
    return this.receipts.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(clientReceiptListQuerySchema))
    query: TClientReceiptListQuery,
  ): Promise<IListStats> {
    return this.receipts.stats(query);
  }

  /** Posted receipts of one client still holding an advance, oldest first. */
  @Get("advances")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  advances(
    @Query(new ZodValidationPipe(clientAdvancesQuerySchema))
    query: TClientAdvancesQuery,
  ): Promise<IClientReceipt[]> {
    return this.receipts.advances(query);
  }

  /** What the caller collected: their posted receipts, per currency. */
  @Get("collected/me")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  myCollected(
    @Query(new ZodValidationPipe(clientReceiptCollectedQuerySchema))
    query: TClientReceiptCollectedQuery,
  ): Promise<IClientReceiptCollectedSummary> {
    return this.receipts.collectedSummary(
      RequestContext.get("userId") ?? "",
      query,
    );
  }

  /** What one staff member collected — the staff page's figures. */
  @Get("collected/user/:userId")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  userCollected(
    @Param("userId", ParseUUIDPipe) userId: string,
    @Query(new ZodValidationPipe(clientReceiptCollectedQuerySchema))
    query: TClientReceiptCollectedQuery,
  ): Promise<IClientReceiptCollectedSummary> {
    return this.receipts.collectedSummary(userId, query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<IClientReceipt> {
    return this.receipts.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createClientReceiptSchema))
    body: TCreateClientReceiptData,
  ): Promise<TCreateClientReceiptResponse> {
    return this.receipts.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateClientReceiptSchema))
    body: TUpdateClientReceiptData,
  ): Promise<TCreateClientReceiptResponse> {
    return this.receipts.update(id, body);
  }

  @Patch(":id/post")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionExtraAction.POST,
  })
  post(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.receipts.post(id);
  }

  /** Allocating an advance settles invoices — the same grant as posting. */
  @Patch(":id/allocate")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionExtraAction.POST,
  })
  allocate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(allocateClientReceiptSchema))
    body: TAllocateClientReceiptData,
  ): Promise<IMessageResponse> {
    return this.receipts.allocate(id, body);
  }

  /** Money out of a cash account — its own grant. */
  @Post(":id/refund")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionExtraAction.REFUND,
  })
  refund(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(refundClientReceiptSchema))
    body: TRefundClientReceiptData,
  ): Promise<TCreateClientReceiptResponse> {
    return this.receipts.refund(id, body);
  }

  @Patch(":id/cancel")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionExtraAction.CANCEL,
  })
  cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelClientReceiptSchema))
    body: TCancelClientReceiptData,
  ): Promise<IMessageResponse> {
    return this.receipts.cancel(id, body);
  }

  /** Raw `text/html`, laid out for print-to-PDF from the browser. */
  @Get(":id/print")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.READ,
  })
  async print(
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    sendPrintHtml(res, await this.receipts.printHtml(id));
  }

  /** Emails the printed page to the other party. */
  @Post(":id/send-email")
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.UPDATE,
  })
  sendEmail(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.receipts.sendEmail(id);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.CLIENT_RECEIPTS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.receipts.remove(id);
  }
}
