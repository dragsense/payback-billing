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
  ESubscriptionFeatures,
  createStaffPaymentSchema,
  createStaffSchema,
  staffListQuerySchema,
  staffSlipQuerySchema,
  querySchema,
  updateStaffPaymentSchema,
  updateStaffSchema,
  type IStaffSlip,
  type TCreateStaffPaymentData,
  type TStaffSlipQuery,
  type TUpdateStaffPaymentData,
  type IMessageResponse,
  type IListStats,
  type IPaginatedResponse,
  type TCreateStaffData,
  type TCreateStaffResponse,
  type TStaffListQuery,
  type TUpdateStaffData,
  type TQuery,
  type IStaff
} from "@payback-billing/contracts";
import {
  CurrentUser,
  RequireFeatures,
  RequirePermissions,
} from "../../common/auth";
import type { UserEntity } from "../../common/base";
import { ZodValidationPipe } from "../../common/validation";
import { StaffSlipService } from "./staff-slip.service";
import { StaffService } from "./staff.service";

@ApiTags("Staff")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.STAFF)
@Controller("staff")
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly slips: StaffSlipService,
  ) {}

  @Get()
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(staffListQuerySchema))
    query: TStaffListQuery,
  ): Promise<IPaginatedResponse<IStaff>> {
    return this.staff.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(staffListQuerySchema))
    query: TStaffListQuery,
  ): Promise<IListStats> {
    return this.staff.stats(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.READ,
  })
   get(@Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(querySchema)) query: TQuery): Promise<IStaff> {
    return this.staff.get(id, query);  
  }

  /** One month of pay — total, paid, remaining. */
  @Get(":id/slip")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionExtraAction.VIEW_PAY,
  })
  slip(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(staffSlipQuerySchema))
    query: TStaffSlipQuery,
  ): Promise<IStaffSlip> {
    return this.staff.slip(id, query);
  }

  /** The slip as a printable page, opened in a browser tab. */
  @Get(":id/slip/print")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionExtraAction.VIEW_PAY,
  })
  async printSlip(
    @Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(staffSlipQuerySchema))
    query: TStaffSlipQuery,
    @Res() res: Response,
  ): Promise<void> {
    res.type("html").send(await this.slips.render(id, query));
  }

  @Post(":id/payments")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionExtraAction.PAY,
  })
  addPayment(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createStaffPaymentSchema))
    body: TCreateStaffPaymentData,
  ): Promise<IMessageResponse> {
    return this.staff.addPayment(id, body);
  }

  @Patch(":id/payments/:paymentId")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionExtraAction.PAY,
  })
  updatePayment(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("paymentId", ParseUUIDPipe) paymentId: string,
    @Body(new ZodValidationPipe(updateStaffPaymentSchema))
    body: TUpdateStaffPaymentData,
  ): Promise<IMessageResponse> {
    return this.staff.updatePayment(id, paymentId, body);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.CREATE,
  })
  create(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(createStaffSchema))
    body: TCreateStaffData,
  ): Promise<TCreateStaffResponse> {
    return this.staff.create(user, body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.UPDATE,
  })
  update(
    @CurrentUser() user: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStaffSchema))
    body: TUpdateStaffData,
  ): Promise<IMessageResponse> {
    return this.staff.update(user, id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.staff.remove(id);
  }

  @Patch(":id/restore")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.UPDATE,
  })
  restore(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.staff.restore(id);
  }
}
