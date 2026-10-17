import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  type Type,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EUserLevels,
  requestBackupSchema,
  type EBackupType,
  type EResource,
  type ESubscriptionFeatures,
  type IBackup,
  type IBackupPreview,
  type IMessageResponse,
  type TRequestBackupData,
  type TRequestBackupResponse,
} from "@payback-billing/contracts";
import type { Response } from "express";
import {
  MaxUserLevel,
  RequireFeatures,
  RequirePermissions,
} from "../../common/auth";
import { SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { BackupsService } from "./backups.service";

/**
 * Streams a finished backup and, once it has gone out whole, removes it —
 * a backup is downloaded once. A download that breaks off leaves it in place.
 */
export async function sendBackup(
  backups: BackupsService,
  type: EBackupType,
  id: string,
  res: Response,
): Promise<void> {
  const { backup, stream, contentType } = await backups.openDownload(type, id);
  res.setHeader("Content-Type", contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${backup.fileName}"`,
  );
  res.on("finish", () => void backups.consume(backup));
  stream.pipe(res);
}

/**
 * The backup routes for one module, under `backups/<type>`, guarded by that
 * module's own read permission (and plan feature) — whoever may read the
 * records may take them away as a file.
 */
export function createBackupController(
  type: EBackupType,
  guard: { resource: EResource; feature?: ESubscriptionFeatures },
): Type<unknown> {
  const read = { resource: guard.resource, action: EPermissionAction.READ };

  @ApiTags("Backups")
  @ApiBearerAuth("access-token")
  // A backup holds the whole business's records, not just the caller's, so a
  // client — who may read their own billings — never makes one.
  @MaxUserLevel(EUserLevels.STAFF)
  @Controller(`backups/${type}`)
  class BackupController {
    constructor(private readonly backups: BackupsService) {}

    /** The business's one backup of this kind, or `null`. */
    @Get()
    @RequirePermissions(read)
    async current(): Promise<{ backup: IBackup | null }> {
      return { backup: await this.backups.current(type) };
    }

    /** How many records these filters would back up. */
    @Post("preview")
    @HttpCode(200)
    @RequirePermissions(read)
    preview(
      @Body(new ZodValidationPipe(requestBackupSchema)) body: TRequestBackupData,
    ): Promise<IBackupPreview> {
      return this.backups.preview(type, body.filters);
    }

    /** Makes the backup, replacing the last one of this kind. */
    @Post()
    @HttpCode(200)
    @RequirePermissions(read)
    request(
      @Body(new ZodValidationPipe(requestBackupSchema)) body: TRequestBackupData,
    ): Promise<TRequestBackupResponse> {
      return this.backups.request(type, body.filters);
    }

    @Get(":id/download")
    @SkipEncryption()
    @RequirePermissions(read)
    download(
      @Param("id", ParseUUIDPipe) id: string,
      @Res() res: Response,
    ): Promise<void> {
      return sendBackup(this.backups, type, id, res);
    }

    @Delete(":id")
    @HttpCode(200)
    @RequirePermissions(read)
    async remove(
      @Param("id", ParseUUIDPipe) id: string,
    ): Promise<IMessageResponse> {
      await this.backups.remove(type, id);
      return { message: "Backup deleted" };
    }
  }

  if (guard.feature) RequireFeatures(guard.feature)(BackupController);
  Object.defineProperty(BackupController, "name", {
    value: `BackupController_${type}`,
  });
  return BackupController;
}
