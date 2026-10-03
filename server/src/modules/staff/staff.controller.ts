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
  EResource,
  ESubscriptionFeatures,
  createStaffSchema,
  staffListQuerySchema,
  querySchema,
  updateStaffSchema,
  type IMessageResponse,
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
import { StaffService } from "./staff.service";

@ApiTags("Staff")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.STAFF)
@Controller("staff")
export class StaffController {
  constructor(private readonly staff: StaffService) {}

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

  @Get(":id")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.READ,
  })
   get(@Param("id", ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(querySchema)) query: TQuery): Promise<IStaff> {
    return this.staff.get(id, query);  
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
