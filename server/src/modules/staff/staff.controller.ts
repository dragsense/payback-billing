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
import { RequirePermissions } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { StaffService } from "./staff.service";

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
