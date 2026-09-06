import {
  isSystemFileFolder,
  USER_UPLOAD_FOLDER,
  type IFileFolderSummary,
  type IFileUpload,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { Folder, FolderLock } from "lucide-react";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { cn } from "~/lib/utils";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { FileGridCard } from "./file-grid-card";

function folderLabel(folder: string) {
  return folder
    .split(/[-_]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export function FilesGallery({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const foldersOp = useOp(store, "listFolders");
  const deleteOp = useOp(store, "deleteFile");
  const folders =
    foldersOp.kind === "query"
      ? ((foldersOp.data as IFileFolderSummary[] | undefined) ?? [])
      : [];
  const foldersLoading = foldersOp.kind === "query" && foldersOp.isPending;
  const page = data as IPaginatedResponse<IFileUpload> | undefined;
  const rows = page?.data ?? [];
  const selectedFolder =
    typeof params.folder === "string" ? params.folder : USER_UPLOAD_FOLDER;
  const systemFolder = isSystemFileFolder(selectedFolder);
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("files.loadFailed")
        : null;

  return (
    <Page title={t("files.title")} description={t("files.description")}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <CardPanel
          title={t("files.folders")}
          description={t("files.selectFolder")}
          className="w-full shrink-0 lg:w-64 xl:w-72"
        >
          {foldersLoading ? (
            <p className="text-sm text-muted-foreground">{t("files.loadingFolders")}</p>
          ) : (
            <div className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto">
              {(folders.length
                ? folders
                : [
                    {
                      folder: USER_UPLOAD_FOLDER,
                      count: 0,
                      isSystem: false,
                    },
                  ]
              ).map((folder) => {
                const selected = folder.folder === selectedFolder;
                const Icon = folder.isSystem ? FolderLock : Folder;
                return (
                  <button
                    key={folder.folder}
                    type="button"
                    onClick={() =>
                      setParams({
                        ...params,
                        page: 1,
                        folder: folder.folder,
                      })
                    }
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors",
                      selected
                        ? "bg-primary/10 text-foreground"
                        : "hover:bg-muted/60",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">
                        {folderLabel(folder.folder)}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {t("files.fileCount", { count: folder.count })}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardPanel>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold">
              {folderLabel(selectedFolder)}
            </h2>
            {systemFolder ? (
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {t("files.systemBadge")}
              </span>
            ) : null}
          </div>
          {systemFolder ? (
            <p className="text-sm text-muted-foreground">
              {t("files.systemFolderNotice")}
            </p>
          ) : null}

          {isPending ? (
            <p className="text-sm text-muted-foreground">{t("files.loading")}</p>
          ) : null}
          {errorMessage ? (
            <p className="text-sm text-destructive">{errorMessage}</p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((item) => (
              <FileGridCard
                key={item.id}
                item={item}
                deletePending={
                  deleteOp.kind === "mutation" && deleteOp.isPending
                }
                onDelete={
                  deleteOp.kind === "mutation" && deleteOp.allowed
                    ? (id) => void deleteOp.run(id)
                    : undefined
                }
              />
            ))}
          </div>

          {!isPending && !errorMessage && rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("files.empty")}</p>
          ) : null}

          {page && page.lastPage > 1 ? (
            <div className="flex items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Number(params.page ?? 1) <= 1}
                onClick={() =>
                  setParams({
                    ...params,
                    page: Math.max(1, Number(params.page ?? 1) - 1),
                  })
                }
              >
                {t("common.actions.previous")}
              </Button>
              <span className="text-xs text-muted-foreground">
                {t("common.pagination.page", { page: page.page, last: page.lastPage })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!page.hasNextPage}
                onClick={() =>
                  setParams({
                    ...params,
                    page: Number(params.page ?? 1) + 1,
                  })
                }
              >
                {t("common.actions.next")}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </Page>
  );
}
