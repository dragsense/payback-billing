import {
  fileListQuerySchema,
  isSystemFileFolder,
  USER_UPLOAD_FOLDER,
  type IFileFolderSummary,
  type IFileUpload,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { Folder, FolderLock } from "lucide-react";
import { ListFilters } from "~/components/form-ui";
import { ListPagination, ListStats } from "~/components/layout-ui";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { FileGridCard } from "./file-grid-card";

function folderLabel(folder: string) {
  return folder
    .split(/[-_]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

/**
 * Folders run across the top as tabs, the filters sit in one row under them,
 * and the files take the full page width below — nothing is pinned to a side
 * rail, so a short folder list leaves no empty column.
 */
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
    <div className="space-y-4">
      {foldersLoading ? (
        <p className="text-sm text-muted-foreground">
          {t("files.loadingFolders")}
        </p>
      ) : (
        <div
          role="tablist"
          aria-label={t("files.folders")}
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {(folders.length
            ? folders
            : [{ folder: USER_UPLOAD_FOLDER, count: 0, isSystem: false }]
          ).map((folder) => {
            const selected = folder.folder === selectedFolder;
            const Icon = folder.isSystem ? FolderLock : Folder;
            return (
              <button
                key={folder.folder}
                type="button"
                role="tab"
                aria-selected={selected}
                title={t("files.fileCount", { count: folder.count })}
                onClick={() =>
                  setParams({ ...params, page: 1, folder: folder.folder })
                }
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                  selected
                    ? "border-primary bg-primary/10 font-medium text-foreground"
                    : "border-border/70 text-muted-foreground hover:bg-muted/60",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {folderLabel(folder.folder)}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    selected ? "bg-primary/15" : "bg-muted",
                  )}
                >
                  {folder.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Folder is chosen in the tabs above; the rest comes from the schema. */}
      <ListFilters
        schema={fileListQuerySchema}
        params={params}
        setParams={setParams}
        showTrashToggle={false}
        className="mb-2 border-b border-border/60 pb-4"
        names={["search", "type", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("files.searchPlaceholder"),
          },
          type: { label: t("common.fields.type") },
          createdAt: { label: t("files.fields.uploadedAt") },
        }}
      />
      <ListStats store={store} name="listFiles" />

      {systemFolder ? (
        <p className="text-sm text-muted-foreground">
          <span className="mr-2 rounded-md bg-muted px-2 py-0.5 text-xs">
            {t("files.systemBadge")}
          </span>
          {t("files.systemFolderNotice")}
        </p>
      ) : null}

      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("files.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {rows.map((item) => (
          <FileGridCard
            key={item.id}
            item={item}
            deletePending={deleteOp.kind === "mutation" && deleteOp.isPending}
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

      {page ? (
        <ListPagination
          className="flex items-center gap-2 pt-2"
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({
              ...params,
              page: Math.max(1, Number(params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            setParams({ ...params, page: Number(params.page ?? 1) + 1 })
          }
        />
      ) : null}
    </div>
  );
}
