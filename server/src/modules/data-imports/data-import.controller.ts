import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
  type Type,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import {
  DATA_IMPORT_MAX_FILE_SIZE,
  EPermissionAction,
  dataImportListQuerySchema,
  startDataImportSchema,
  type EDataImportType,
  type EResource,
  type ESubscriptionFeatures,
  type IDataImport,
  type IDataImportUpload,
  type IPaginatedResponse,
  type TDataImportListQuery,
  type TStartDataImportData,
} from "@payback-billing/contracts";
import type { Response } from "express";
import { memoryStorage } from "multer";
import { RequireFeatures, RequirePermissions } from "../../common/auth";
import { SkipEncryption } from "../../common/security";
import { ZodValidationPipe } from "../../common/validation";
import { DataImportsService } from "./data-imports.service";

/**
 * The import routes for one module, under `imports/<type>`, guarded by that
 * module's own permission (and plan feature): reading its records lets you
 * see its imports, creating them lets you import.
 *
 * A module adds the class this returns to its `controllers`.
 */
export function createDataImportController(
  type: EDataImportType,
  guard: { resource: EResource; feature?: ESubscriptionFeatures },
): Type<unknown> {
  const read = { resource: guard.resource, action: EPermissionAction.READ };
  const create = { resource: guard.resource, action: EPermissionAction.CREATE };

  @ApiTags("Imports")
  @ApiBearerAuth("access-token")
  @Controller(`imports/${type}`)
  class DataImportController {
    constructor(private readonly imports: DataImportsService) {}

    @Get()
    @RequirePermissions(read)
    list(
      @Query(new ZodValidationPipe(dataImportListQuerySchema))
      query: TDataImportListQuery,
    ): Promise<IPaginatedResponse<IDataImport>> {
      return this.imports.list(type, query);
    }

    @Get("template")
    @SkipEncryption()
    @RequirePermissions(read)
    async template(@Res() res: Response): Promise<void> {
      this.send(res, await this.imports.template(type), `${type}-import-template.xlsx`);
    }

    @Post("upload")
    @ApiConsumes("multipart/form-data")
    @RequirePermissions(create)
    @UseInterceptors(
      FileInterceptor("file", {
        storage: memoryStorage(),
        limits: { fileSize: DATA_IMPORT_MAX_FILE_SIZE },
      }),
    )
    upload(
      @UploadedFile() file?: Express.Multer.File,
    ): Promise<IDataImportUpload> {
      return this.imports.upload(type, file);
    }

    @Get(":id")
    @RequirePermissions(read)
    get(@Param("id", ParseUUIDPipe) id: string): Promise<IDataImport> {
      return this.imports.get(type, id);
    }

    @Post(":id/start")
    @HttpCode(200)
    @RequirePermissions(create)
    start(
      @Param("id", ParseUUIDPipe) id: string,
      @Body(new ZodValidationPipe(startDataImportSchema))
      body: TStartDataImportData,
    ): Promise<IDataImport> {
      return this.imports.start(type, id, body);
    }

    @Post(":id/cancel")
    @HttpCode(200)
    @RequirePermissions(create)
    cancel(@Param("id", ParseUUIDPipe) id: string): Promise<IDataImport> {
      return this.imports.cancel(type, id);
    }

    private send(res: Response, buffer: Buffer, fileName: string): void {
      res.setHeader("Content-Type", this.imports.workbookMimeType);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}"`,
      );
      res.end(buffer);
    }
  }

  if (guard.feature) RequireFeatures(guard.feature)(DataImportController);
  // Each module's controller is its own class; name it so logs can tell.
  Object.defineProperty(DataImportController, "name", {
    value: `DataImportController_${type}`,
  });
  return DataImportController;
}
