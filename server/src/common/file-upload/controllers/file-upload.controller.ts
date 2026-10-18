import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import {
  createFileUploadSchema,
  EPermissionAction,
  EResource,
  EUserLevels,
  fileListQuerySchema,
  updateFileUploadSchema,
  type IFileFolderSummary,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateFileUpload,
  type TFileListQuery,
  type TUpdateFileUpload,
} from "@payback-billing/contracts";
import type { Response } from "express";
import { memoryStorage } from "multer";
import { RequirePermissions, RequireUserLevels } from "../../auth";
import { SkipEncryption } from "../../security";
import { ZodValidationPipe } from "../../validation";
import { FileUploadEntity } from "../entities";
import { FileValidationPipe } from "../pipes/file-validation.pipe";
import { FileUploadService } from "../services/file-upload.service";

@ApiTags("Files")
@Controller("files")
export class FileUploadController {
  constructor(private readonly files: FileUploadService) {}

  @Get()
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.READ,
  })
  list(
    @Query(new ZodValidationPipe(fileListQuerySchema)) query: TFileListQuery,
  ): Promise<IPaginatedResponse<FileUploadEntity>> {
    return this.files.list(query);
  }

  @Get("stats")
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.READ,
  })
  stats(
    @Query(new ZodValidationPipe(fileListQuerySchema)) query: TFileListQuery,
  ): Promise<IListStats> {
    return this.files.stats(query);
  }

  @Get("folders")
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.READ,
  })
  listFolders(): Promise<IFileFolderSummary[]> {
    return this.files.listFolders();
  }

  @Get(":id")
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.READ,
  })
  get(@Param("id") id: string): Promise<FileUploadEntity> {
    return this.files.get(id);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.CREATE,
  })
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(
    FileInterceptor("file", { storage: memoryStorage() }),
  )
  create(
    @Body(new ZodValidationPipe(createFileUploadSchema))
    body: TCreateFileUpload,
    @UploadedFile(
      new FileValidationPipe({
        maxSize: 50 * 1024 * 1024,
        minSize: 1,
        required: false,
      }),
    )
    file?: Express.Multer.File,
  ): Promise<IMessageResponse> {
    return this.files.create(body, file);
  }

  @Patch(":id")
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.UPDATE,
  })
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(
    FileInterceptor("file", { storage: memoryStorage() }),
  )
  update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateFileUploadSchema))
    body: TUpdateFileUpload,
    @UploadedFile(
      new FileValidationPipe({
        maxSize: 50 * 1024 * 1024,
        minSize: 1,
        required: false,
      }),
    )
    file?: Express.Multer.File,
  ): Promise<IMessageResponse> {
    return this.files.update(id, body, file);
  }

  @Delete(":id")
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.DELETE,
  })
  remove(@Param("id") id: string): Promise<IMessageResponse> {
    return this.files.deleteFile(id);
  }

  @Get(":id/download")
  @RequirePermissions({
    resource: EResource.FILES,
    action: EPermissionAction.READ,
  })
  @SkipEncryption()
  async download(
    @Param("id") id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.files.get(id);
    await this.stream(res, file, "attachment");
  }

  /**
   * A file's bytes for whoever is signed in to its business — how private
   * files (everything outside `PUBLIC_UPLOAD_FOLDERS`) are reached; their
   * `url` points here. Images open inline, anything else downloads.
   */
  @Get(":id/content")
  @SkipEncryption()
  async content(
    @Param("id", ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.files.getForContent(id);
    const inline = /^image\/(png|jpe?g|gif|webp)$/.test(file.mimeType);
    await this.stream(res, file, inline ? "inline" : "attachment");
  }

  private async stream(
    res: Response,
    file: FileUploadEntity,
    disposition: "inline" | "attachment",
  ): Promise<void> {
    try {
      const stream = await this.files.getFileReadStream(file);
      if (file.mimeType) res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Content-Disposition", contentDisposition(disposition, file.name));
      // Even if a file is not what it claims, it runs nothing here.
      res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
      res.setHeader("Cache-Control", "private, no-store");
      stream.pipe(res);
    } catch {
      throw new NotFoundException("File missing on server");
    }
  }
}

/** RFC 6266: an ASCII fallback plus the real (UTF-8) name — quotes and line breaks can't break the header. */
function contentDisposition(type: "inline" | "attachment", name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_") || "file";
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
