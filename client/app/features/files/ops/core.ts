import { USER_UPLOAD_FOLDER } from "@payback-billing/contracts";
import { opT } from "~/locales";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { filesService } from "../api";
import { FilesGallery } from "../list/files-gallery";
import { fileKeys } from "../query-keys";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listFiles");
  refetchOp(ops, "listFolders");
  invalidateQueriesKey(fileKeys.lists());
  invalidateQueriesKey(fileKeys.folders());
};

export const filesOpsCore = {
  listFolders: {
    kind: "query" as const,
    fetch: () => filesService.listFolders(),
    queryKey: () => fileKeys.folders(),
    invalidateKey: fileKeys.folders(),
    auto: true,
    queryOptions: { staleTime: 30_000 },
  },
  listFiles: {
    kind: "query" as const,
    initialParams: { page: 1, limit: 40, folder: USER_UPLOAD_FOLDER },
    queryKey: fileKeys.list,
    invalidateKey: fileKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      filesService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 40),
        folder:
          typeof params.folder === "string"
            ? params.folder
            : USER_UPLOAD_FOLDER,
        search:
          typeof params.search === "string" ? params.search : undefined,
      }),
    component: FilesGallery,
    auto: false,
  },
  deleteFile: {
    kind: "mutation" as const,
    confirm: {
      title: () => opT("files.deleteConfirm.title"),
      description: () => opT("files.deleteConfirm.description"),
      confirmLabel: () => opT("files.deleteConfirm.confirmLabel"),
      tone: "destructive" as const,
    },
    mutate: (vars: unknown) => filesService.remove(String(vars)),
    onSuccess,
  },
  /** Upload one file — data only; callers use the returned `id`. */
  uploadFile: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const { file, folder } = vars as { file: File; folder?: string };
      return filesService.upload(file, folder);
    },
    auto: false,
  },
} satisfies Record<string, OpConfig>;
