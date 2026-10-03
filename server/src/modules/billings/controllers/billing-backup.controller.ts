import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  billingBackupListQuerySchema,
  createBillingBackupSchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBillingBackupListQuery,
  type TCreateBillingBackupData,
} from "@payback-billing/contracts";
import type { Response } from "express";
import { RequirePermissions } from "../../../common/auth";
import { SkipEncryption } from "../../../common/security";
import { ZodValidationPipe } from "../../../common/validation";
import { BillingBackupEntity } from "../entities";
import { BillingBackupService } from "../services";
import type { TBillingBackupPreview } from "../services/billing-backup.service";

@ApiTags("Billing Backups")
@ApiBearerAuth("access-token")
@Controller("billings-backups")
export class BillingBackupController {
  constructor(private readonly backups: BillingBackupService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(billingBackupListQuerySchema))
    query: TBillingBackupListQuery,
  ): Promise<IPaginatedResponse<BillingBackupEntity>> {
    return this.backups.list(query);
  }

  @Get("user/:userId")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  listForUser(
    @Param("userId", ParseUUIDPipe) userId: string,
    @Query(new ZodValidationPipe(billingBackupListQuerySchema))
    query: TBillingBackupListQuery,
  ): Promise<IPaginatedResponse<BillingBackupEntity>> {
    return this.backups.list({ ...query, userId });
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<BillingBackupEntity> {
    return this.backups.get(id);
  }

  @Get(":id/download")
  @SkipEncryption()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  async download(
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const { backup, stream } = await this.backups.openDownload(id);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${backup.fileName}"`,
    );
    stream.pipe(res);
  }

  /** Count + per-currency totals of the billings these filters would back up. */
  @Post("preview")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  preview(
    @Body(new ZodValidationPipe(createBillingBackupSchema))
    body: TCreateBillingBackupData,
  ): Promise<TBillingBackupPreview> {
    return this.backups.preview(body);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.CREATE,
  })
  create(
    @Body(new ZodValidationPipe(createBillingBackupSchema))
    body: TCreateBillingBackupData,
  ): Promise<IMessageResponse & { id: string }> {
    return this.backups.create(body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id", ParseUUIDPipe) id: string): Promise<IMessageResponse> {
    return this.backups.remove(id);
  }
}
