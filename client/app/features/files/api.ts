import type {
  IFileFolderSummary,
  IFileUpload,
  IMessageResponse,
  IPaginatedResponse,
  TFileListQuery,
} from "@payback-billing/contracts";
import { apiRequest, BaseService } from "~/lib/api";

class FilesService extends BaseService<IFileUpload> {
  constructor() {
    super("/files");
  }

  list(query: Partial<TFileListQuery> = {}) {
    return this.get<IFileUpload>({
      page: query.page ?? 1,
      limit: query.limit ?? 40,
      ...query,
    }) as Promise<IPaginatedResponse<IFileUpload>>;
  }

  listFolders() {
    return this.getAll<IFileFolderSummary>(undefined, "/folders");
  }

  /** Multipart upload — returns the new file's id + public url. */
  upload(file: File, folder?: string) {
    const form = new FormData();
    form.append("file", file);
    if (folder) form.append("folder", folder);
    return apiRequest<IMessageResponse & { id: string; url: string }>("/files", {
      method: "POST",
      data: form,
    });
  }

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const filesService = new FilesService();
