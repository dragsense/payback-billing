import { USER_UPLOAD_FOLDER } from "@payback-billing/contracts";
import { opT } from "~/locales";
import { FileText, Files, HardDrive, Image } from "lucide-react";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { pickDefined } from "~/lib/api";
import { filesService } from "../api";
import { FilesGallery } from "../list/files-gallery";
import { fileKeys } from "../query-keys";

const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listFiles");
  refetchOp(ops, "listFolders");
  invalidateQueriesKey(fileKeys.lists());
  invalidateQueriesKey(fileKeys.folders());
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 40),
  folder: typeof params.folder === "string" ? params.folder : USER_UPLOAD_FOLDER,
  search: typeof params.search === "string" ? params.search : undefined,
  ...pickDefined(params, ["type", "createdAt"]),
});

/** Bytes as the largest unit that keeps the number readable. */
function formatSize(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
}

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
      filesService.list(listQuery(params)),
    /** Of the folder the gallery is showing. */
    stats: {
      fetch: (params: Record<string, unknown>) =>
        filesService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.files", icon: Files },
        { key: "images", label: "listStats.images", icon: Image },
        { key: "documents", label: "listStats.documents", icon: FileText },
        { key: "size", label: "listStats.storage", icon: HardDrive, format: formatSize },
      ],
    },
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
