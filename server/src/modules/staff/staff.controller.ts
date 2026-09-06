import {
  Body,
  Controller,
  Get,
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
  createStaffSchema,
  staffListQuerySchema,
  updateStaffSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateStaffData,
  type TCreateStaffResponse,
  type TStaffListQuery,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { StaffService } from "./staff.service";
import { StaffEntity } from "./entities";

@ApiTags("Staff")
@ApiBearerAuth("access-token")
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
  ): Promise<IPaginatedResponse<StaffEntity>> {
    return this.staff.list(query);
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<StaffEntity> {
    return this.staff.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createStaffSchema))
    body: TCreateStaffData,
  ): Promise<TCreateStaffResponse> {
    return this.staff.create(body);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.STAFF,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStaffSchema))
    body: TUpdateStaffData,
  ): Promise<IMessageResponse> {
    return this.staff.update(id, body);
  }
}
