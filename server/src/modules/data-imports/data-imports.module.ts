import { BullModule } from "@nestjs/bull";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BullBoardModule } from "@bull-board/nestjs";
import { BullAdapter } from "@bull-board/api/bullAdapter";
import { isBullBoardEnabled } from "../../config/bull-board.config";
import {
  BaseBusinessModule,
  BaseNotificationsModule,
  RolesModule,
} from "../../common/base";
import { FileUploadModule } from "../../common/file-upload";
import { BackupsModule } from "../backups";
import { DataImportRegistry } from "./data-import.registry";
import { DataImportsCleanup } from "./data-imports.cleanup";
import { DataImportsProcessor } from "./data-imports.processor";
import { DATA_IMPORT_QUEUE, DataImportsService } from "./data-imports.service";
import { DataImportEntity } from "./entities/data-import.entity";

/**
 * Sheet imports, shared by every module that takes one. It knows no module:
 * each registers what it imports with `DataImportRegistry` and mounts its
 * routes with `createDataImportController`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([DataImportEntity]),
    BullModule.registerQueue({ name: DATA_IMPORT_QUEUE }),
    ...(isBullBoardEnabled()
      ? [
          BullBoardModule.forFeature({
            name: DATA_IMPORT_QUEUE,
            adapter: BullAdapter,
          }),
        ]
      : []),
    RolesModule,
    BaseBusinessModule,
    FileUploadModule,
    BaseNotificationsModule,
    BackupsModule,
  ],
  providers: [
    DataImportRegistry,
    DataImportsService,
    DataImportsProcessor,
    DataImportsCleanup,
  ],
  // BackupsModule too: a module with an import mounts its backup routes
  // beside it, and those need the backups service.
  exports: [DataImportRegistry, DataImportsService, BackupsModule],
})
export class DataImportsModule {}
