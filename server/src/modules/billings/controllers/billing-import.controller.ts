import {
  BadRequestException,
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
  EPermissionAction,
  EResource,
  billingImportSchema,
  type IBillingImportResult,
  type TBillingImportData,
} from "@payback-billing/contracts";
import type { Response } from "express";
import { memoryStorage } from "multer";
import { RequirePermissions } from "../../../common/auth";
import { SkipEncryption } from "../../../common/security";
import { ZodValidationPipe } from "../../../common/validation";
import { BillingImportService } from "../services";
import { BillingIntegrationSubmissionService } from "../services/integrations/billing-integration-submission.service";

const EXCEL_MIME_TYPES = [
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel.sheet.macroenabled.12",
  "application/octet-stream",
];

@ApiTags("Billing Import")
@ApiBearerAuth("access-token")
@Controller("billings/import")
export class BillingImportController {
  constructor(
    private readonly imports: BillingImportService,
    private readonly submissions: BillingIntegrationSubmissionService,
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
  @UseInterceptors(FileInterceptor("file", { storage: memoryStorage() }))
  async importFromExcel(
    @Body(new ZodValidationPipe(billingImportSchema))
    body: TBillingImportData,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<IBillingImportResult> {
    // Before any row is created — see `BillingsController.create`.
    if (body.sendToIntegration) {
      await this.submissions.assertEnabled(body.sendToIntegration);
    }
    if (!file) throw new BadRequestException("Excel file is required");
    if (!EXCEL_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        "Invalid file type. Please upload an Excel file (.xlsx / .xlsm)",
      );
    }
    return this.imports.importFromExcel(file, body);
  }
}
