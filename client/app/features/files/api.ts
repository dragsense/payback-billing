import type {
  IFileFolderSummary,
  IFileUpload,
  IMessageResponse,
  IPaginatedResponse,
  TFileListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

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

  remove(id: string) {
    return this.delete(undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const filesService = new FilesService();
