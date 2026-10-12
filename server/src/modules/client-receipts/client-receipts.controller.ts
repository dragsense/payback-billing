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
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  allocateClientReceiptSchema,
  cancelClientReceiptSchema,
  clientReceiptListQuerySchema,
  createClientReceiptSchema,
  updateClientReceiptSchema,
  type IClientReceipt,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TAllocateClientReceiptData,
  type TCancelClientReceiptData,
  type TClientReceiptListQuery,
  type TCreateClientReceiptData,
  type TCreateClientReceiptResponse,
  type TUpdateClientReceiptData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ClientReceiptsService } from "./client-receipts.service";

@ApiTags("Client receipts")
@ApiBearerAuth("access-token")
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
    res.type("html").send(await this.receipts.printHtml(id));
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
