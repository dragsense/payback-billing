import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EFileType,
  EResource,
  EUserLevels,
  fileListQuerySchema,
  filtersFromListSchema,
  isSystemFileFolder,
  USER_UPLOAD_FOLDER,
  type IFileFolderSummary,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateFileUpload,
  type TFileListQuery,
  type TUpdateFileUpload,
} from "@payback-billing/contracts";
import type { Readable } from "node:stream";
import { PermissionsService } from "../../base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../database";
import {
  countWhere,
  type EntityKey,
  type EntityQueryConfig,
} from "../../query";
import {
  FileUploadEntity,
  isStoredPrivately,
  privateFileUrl,
} from "../entities";
import {
  buildUploadKey,
  isPublicUploadFolder,
  STORAGE_PROVIDER,
  type StorageProvider,
} from "../storage/interfaces/storage-provider.interface";
import { detectFileType } from "../utils/detect-file-type";

export const FILE_UPLOAD_QUERY: EntityQueryConfig = {
  alias: "file",
  searchable: ["name", "originalName", "folder"],
  sortable: ["createdAt", "name", "size", "folder"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(fileListQuerySchema),
  // Platform owner, admin and staff see the tenant's files (staff are held
  // back by permission); everyone else only what they uploaded.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.PLATFORM_OWNER ||
    userLevel === EUserLevels.ADMIN ||
    userLevel === EUserLevels.STAFF
      ? []
      : { type: "owner", userId: String(userId) },
};

@Injectable()
export class FileUploadService implements OnModuleInit {
  private readonly entity: IBoundEntityService<FileUploadEntity>;

  constructor(
    private readonly entityService: EntityService,
    @Inject(STORAGE_PROVIDER)
    private readonly storage: StorageProvider,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(FileUploadEntity, FILE_UPLOAD_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.FILES);
  }

  /**
   * Persist file metadata (+ optional storage upload).
   * Returns the entity for internal callers (e.g. themes, saveFile:false flows).
   * HTTP create path should return {@link create} message response.
   */
  async createFile(
    input: TCreateFileUpload,
    file?: Express.Multer.File,
    saveFile = true,
    /**
     * Who uploads it. A multipart request can reach the handler without the
     * request context the tenant is normally stamped from, which files the row
     * under no tenant — the platform's — so an upload route passes its
     * signed-in user and the row is stamped from that instead.
     */
    uploader?: { id: string; tenantId: string | null },
  ): Promise<FileUploadEntity> {
    const folder = input.folder?.trim() || USER_UPLOAD_FOLDER;
    const owner = uploader
      ? {
          tenantId: uploader.tenantId ?? null,
          createdByUserId: uploader.id,
          updatedByUserId: uploader.id,
        }
      : {};

    if (file) {
      assertFitsFolder(folder, file);
      const relativePath = buildUploadKey(folder, file.originalname);
      if (saveFile) {
        await this.storage.upload(relativePath, file.buffer, file.mimetype);
      }
      const id = randomUUID();
      return this.entity.create({
        ...owner,
        id,
        name: input.name?.trim() || file.originalname,
        originalName: file.originalname,
        type: detectFileType(file.mimetype),
        mimeType: file.mimetype,
        size: file.size,
        path: relativePath,
        folder,
        url: this.urlFor(id, folder, relativePath),
      });
    }

    if (input.url) {
      return this.entity.create({
        ...owner,
        name: input.name?.trim() || "remote-file",
        originalName: input.name?.trim() || "remote-file",
        type: input.type ?? detectFileType(""),
        mimeType: "",
        size: 0,
        path: input.url,
        folder,
        url: input.url,
      });
    }

    throw new BadRequestException("Either file or url must be provided");
  }

  async create(
    input: TCreateFileUpload,
    file?: Express.Multer.File,
    uploader?: { id: string; tenantId: string | null },
  ): Promise<IMessageResponse & { id: string; url: string }> {
    const row = await this.createFile(input, file, true, uploader);
    return { message: "File created", id: row.id, url: row.url };
  }

  async updateFile(
    id: string,
    input: TUpdateFileUpload,
    file?: Express.Multer.File,
    saveFile = true,
  ): Promise<FileUploadEntity> {
    const existing = await this.entity.require(id);
    const patch: Partial<FileUploadEntity> = {};

    if (file) {
      assertFitsFolder(existing.folder, file);
      if (saveFile && existing.path) {
        await this.deleteStoredFile(existing.path);
      }
      const relativePath = buildUploadKey(
        existing.folder,
        file.originalname,
      );
      if (saveFile) {
        await this.storage.upload(relativePath, file.buffer, file.mimetype);
      }
      patch.name = input.name?.trim() || file.originalname;
      patch.originalName = file.originalname;
      patch.type = detectFileType(file.mimetype);
      patch.mimeType = file.mimetype;
      patch.size = file.size;
      patch.path = relativePath;
      patch.url = this.urlFor(id, existing.folder, relativePath);
    } else {
      if (input.name !== undefined) patch.name = input.name.trim();
      if (input.type !== undefined) patch.type = input.type;
    }

    return this.entity.update(id, patch);
  }

  async update(
    id: string,
    input: TUpdateFileUpload,
    file?: Express.Multer.File,
  ): Promise<IMessageResponse> {
    await this.updateFile(id, input, file);
    return { message: "File updated" };
  }

  list(
    query: TFileListQuery,
  ): Promise<IPaginatedResponse<FileUploadEntity>> {
    return this.entity.list(query);
  }

  /** The list page's figures, over the files its filters match; `size` in bytes. */
  stats(query: TFileListQuery) {
    return this.entity.stats(query, {
      images: countWhere(`"file"."type" = '${EFileType.IMAGE}'`),
      documents: countWhere(`"file"."type" = '${EFileType.DOCUMENT}'`),
      size: `COALESCE(SUM("file"."size"), 0)`,
    });
  }

  /** Where a stored file is fetched: a static url when public, else the signed-in route. */
  private urlFor(id: string, folder: string, path: string): string {
    return isStoredPrivately(folder, path)
      ? privateFileUrl(id)
      : this.storage.getPublicUrl(path);
  }

  /**
   * A file's bytes for `GET /files/:id/content`: anyone signed in to the
   * same business — the random id is what they need, and they only learn it
   * from records they may already read.
   */
  getForContent(id: string): Promise<FileUploadEntity> {
    return this.entity.require(id, { access: [] });
  }

  get(key: EntityKey): Promise<FileUploadEntity> {
    return this.entity.require(key);
  }

  async listFolders(): Promise<IFileFolderSummary[]> {
    // Built like `list`, so the counts cover exactly the files it returns:
    // same tenant, same owner scope, soft-deleted rows left out.
    const qb = await this.entity.query();
    const rows = await qb
      .select("file.folder", "folder")
      .addSelect("COUNT(*)", "count")
      .groupBy("file.folder")
      .orderBy("file.folder", "ASC")
      .getRawMany<{ folder: string; count: string }>();

    const folders = rows.map((row) => ({
      folder: row.folder || USER_UPLOAD_FOLDER,
      count: Number(row.count) || 0,
      isSystem: isSystemFileFolder(row.folder),
    }));

    if (!folders.some((item) => item.folder === USER_UPLOAD_FOLDER)) {
      folders.unshift({
        folder: USER_UPLOAD_FOLDER,
        count: 0,
        isSystem: false,
      });
    }

    return folders.sort((a, b) => {
      if (a.folder === USER_UPLOAD_FOLDER) return -1;
      if (b.folder === USER_UPLOAD_FOLDER) return 1;
      return a.folder.localeCompare(b.folder);
    });
  }

  assertCanDeleteFromFileManager(file: FileUploadEntity): void {
    if (isSystemFileFolder(file.folder)) {
      throw new ForbiddenException(
        `Files in the system folder "${file.folder}" cannot be deleted from the file manager`,
      );
    }
  }

  async deleteFile(
    id: string,
    options?: {
      allowSystemFolder?: boolean;
      /**
       * Find the file whoever's tenant it was filed under. For a caller that
       * has already established the file is its own to remove — a theme's
       * logo may have been uploaded from the main domain, under no tenant.
       */
      unscoped?: boolean;
    },
  ): Promise<IMessageResponse> {
    await this.entity.softDelete(
      id,
      {
        beforeDelete: async (file) => {
          if (!options?.allowSystemFolder) {
            this.assertCanDeleteFromFileManager(file);
          }
          await this.deleteStoredFile(file.path);
        },
      },
      options?.unscoped ? { access: [], skipTenantScope: true } : undefined,
    );
    return { message: "File deleted" };
  }

  /** Persist bytes after a transactional DB insert (`saveFile: false`). */
  async saveFiles(
    items: { file: Express.Multer.File; fileUpload: FileUploadEntity }[],
  ): Promise<void> {
    for (const item of items) {
      if (!item.fileUpload.path) {
        throw new BadRequestException("File path missing");
      }
      await this.storage.upload(
        item.fileUpload.path,
        item.file.buffer,
        item.file.mimetype,
      );
    }
  }

  async deleteFiles(files: FileUploadEntity[]): Promise<void> {
    for (const file of files) {
      await this.deleteFile(file.id, { allowSystemFolder: true });
    }
  }

  async getFileReadStream(file: FileUploadEntity): Promise<Readable> {
    if (!file.path) throw new NotFoundException("File path missing");
    if (this.storage.getLegacyLocalReadStream) {
      const legacy = await this.storage.getLegacyLocalReadStream(file.path);
      if (legacy) return legacy;
    }
    return this.storage.getReadStream(file.path);
  }

  private async deleteStoredFile(path: string | null): Promise<void> {
    if (!path || path.startsWith("http://") || path.startsWith("https://")) {
      return;
    }
    try {
      await this.storage.delete(path);
    } catch {
      /* ignore missing blob */
    }
    try {
      await this.storage.deleteLegacyLocal?.(path);
    } catch {
      /* ignore */
    }
  }
}

/** Public folders are served to anyone, so they take raster images only. */
function assertFitsFolder(folder: string, file: Express.Multer.File): void {
  if (
    isPublicUploadFolder(folder) &&
    !/^image\/(png|jpeg|gif|webp)$/.test(file.mimetype)
  ) {
    throw new BadRequestException(
      "This folder takes PNG, JPG, GIF or WebP images only",
    );
  }
}
