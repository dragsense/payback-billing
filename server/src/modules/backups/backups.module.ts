import { BullModule } from "@nestjs/bull";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BullBoardModule } from "@bull-board/nestjs";
import { BullAdapter } from "@bull-board/api/bullAdapter";
import { isBullBoardEnabled } from "../../config/bull-board.config";
import { BaseNotificationsModule, RolesModule } from "../../common/base";
import { FileUploadModule } from "../../common/file-upload";
import { BackupRegistry } from "./backup.registry";
import { BackupsProcessor } from "./backups.processor";
import { BACKUP_QUEUE, BackupsService } from "./backups.service";
import { BackupEntity } from "./entities/backup.entity";

/**
 * Backups, shared by every module that offers one. It knows no module: each
 * registers how its backup is built with `BackupRegistry` and mounts its
 * routes with `createBackupController`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([BackupEntity]),
    BullModule.registerQueue({ name: BACKUP_QUEUE }),
    ...(isBullBoardEnabled()
      ? [BullBoardModule.forFeature({ name: BACKUP_QUEUE, adapter: BullAdapter })]
      : []),
    RolesModule,
    FileUploadModule,
    BaseNotificationsModule,
  ],
  providers: [BackupRegistry, BackupsService, BackupsProcessor],
  exports: [BackupRegistry, BackupsService],
})
export class BackupsModule {}
