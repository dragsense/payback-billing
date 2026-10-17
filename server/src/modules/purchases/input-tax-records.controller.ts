import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  inputTaxRecordListQuerySchema,
  updateInputTaxRecordSchema,
  type IInputTaxRecord,
  type IListStats,
  type IPaginatedResponse,
  type TInputTaxRecordListQuery,
  type TUpdateInputTaxRecordData,
} from "@payback-billing/contracts";
import { RequireFeatures, RequirePermissions , RequireUserLevels } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { InputTaxRecordsService } from "./input-tax-records.service";

@ApiTags("Input tax register")
@ApiBearerAuth("access-token")
@RequireFeatures(ESubscriptionFeatures.PRODUCTS)
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("input-tax-records")
export class InputTaxRecordsController {
  constructor(private readonly records: InputTaxRecordsService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.INPUT_TAX,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(inputTaxRecordListQuerySchema))
    query: TInputTaxRecordListQuery,
  ): Promise<IPaginatedResponse<IInputTaxRecord>> {
    return this.records.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.INPUT_TAX,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(inputTaxRecordListQuerySchema))
    query: TInputTaxRecordListQuery,
  ): Promise<IListStats> {
    return this.records.stats(query);
  }

  /** Mark a line claimed or matched with the tax authority. */
  @Patch(":id")
  @RequirePermissions({
    resource: EResource.INPUT_TAX,
    action: EPermissionAction.UPDATE,
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateInputTaxRecordSchema))
    body: TUpdateInputTaxRecordData,
  ): Promise<IInputTaxRecord> {
    return this.records.update(id, body);
  }
}
