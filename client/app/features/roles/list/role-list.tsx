import type { IPaginatedResponse, IRole } from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

/** Permission chips shown per row before collapsing into "+N". */
const MAX_PERMISSION_BADGES = 4;

export function RoleList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const updateOp = useOp(store, "updateRole");
  const remove = useOp(store, "deleteRole");

  const page = data as IPaginatedResponse<IRole> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("roles.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IRole>[]>(
    () => [
      {
        accessorKey: "name",
        header: t("roles.fields.name"),
        meta: { className: "font-medium" },
      },
      {
        accessorKey: "code",
        header: t("roles.fields.code"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "description",
        header: t("roles.fields.description"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.description || t("common.status.dash"),
      },
      {
        id: "permissions",
        header: t("roles.fields.permissions"),
        cell: ({ row }) => {
          const names = (row.original.rolePermissions ?? [])
            .map((link) => link.permission?.displayName)
            .filter((name): name is string => Boolean(name));
          if (names.length === 0) return t("roles.noPermissions");
          const hidden = names.length - MAX_PERMISSION_BADGES;
          return (
            <div className="flex flex-wrap gap-1">
              {names.slice(0, MAX_PERMISSION_BADGES).map((name) => (
                <Badge key={name} variant="secondary">
                  {name}
                </Badge>
              ))}
              {hidden > 0 ? <Badge variant="outline">+{hidden}</Badge> : null}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.isSystem ? (
            <span className="text-xs text-muted-foreground">
              {t("roles.system")}
            </span>
          ) : (
            <div className="flex justify-end gap-2">
              {updateOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateOp.open(row.original)}
                >
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={row.original.id} />
            </div>
          ),
      },
    ],
    [t, updateOp, remove],
  );

  return (
    <>
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("roles.empty")}
      />

      {page ? (
        <ListPagination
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
    </>
  );
}
