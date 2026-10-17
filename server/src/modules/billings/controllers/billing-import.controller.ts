import {
  Body,
  Controller,
  Get,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import {
  EUserLevels,
  DATA_IMPORT_MAX_FILE_SIZE,
  EPermissionAction,
  EResource,
  TAX_IMPORT_EXTENSIONS,
  billingImportSchema,
  type IMessageResponse,
  type TBillingImportData,
} from "@payback-billing/contracts";
import type { Response } from "express";
import { memoryStorage } from "multer";
import { RequirePermissions , RequireUserLevels } from "../../../common/auth";
import { SkipEncryption } from "../../../common/security";
import { ZodValidationPipe } from "../../../common/validation";
import { assertImportFile } from "../../data-imports";
import { BillingImportService } from "../services";

@ApiTags("Billing Import")
@ApiBearerAuth("access-token")
// Inside the business only — a business owner or client never reaches it.
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.ADMIN, EUserLevels.STAFF)
@Controller("billings/import")
export class BillingImportController {
  constructor(
    private readonly imports: BillingImportService,
  ) {}

  @Get("template")
  @SkipEncryption()
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.READ,
  })
  downloadTemplate(@Res() res: Response): void {
    res.download(this.imports.getTemplatePath(), "billing-import-template.xlsm");
  }

  @Post("excel")
  @ApiConsumes("multipart/form-data")
  @RequirePermissions({
    resource: EResource.BILLINGS,
    action: EPermissionAction.CREATE,
  })
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: DATA_IMPORT_MAX_FILE_SIZE },
    }),
  )
  async importFromExcel(
    @Body(new ZodValidationPipe(billingImportSchema))
    body: TBillingImportData,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<IMessageResponse> {
    // Size, extension and that it really is a workbook — the browser's
    // declared type is not trusted for any of them.
    assertImportFile(file, TAX_IMPORT_EXTENSIONS);
    // Only stores the file and queues it — the rows are imported on the queue.
    return this.imports.queueImport(file, body);
  }
}
