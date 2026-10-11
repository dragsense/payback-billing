import {
  EUserLevels,
  userListQuerySchema,
  type IPaginatedResponse,
  type IUser,
} from "@payback-billing/contracts";
import { Eye, KeyRound, Pencil } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { ListFilters } from "~/components/form-ui";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  RestoreRowButton,
  type TableColumnDef,
  ListStats,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { APP_ROUTES } from "~/config/routes.config";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import type { TranslationKey } from "~/locales";
import { useMaybeOp, useOp, type QueryOpComponentProps } from "~/ops";

/** The list returns the user row as stored — `level` included. */
type UserRow = IUser & { level: EUserLevels };

const LEVEL_KEYS: Record<EUserLevels, TranslationKey> = {
  [EUserLevels.PLATFORM_OWNER]: "users.levels.platformOwner",
  [EUserLevels.SUPER_ADMIN]: "users.levels.superAdmin",
  [EUserLevels.ADMIN]: "users.levels.admin",
  [EUserLevels.STAFF]: "users.levels.staff",
  [EUserLevels.CLIENT]: "users.levels.client",
};

/** Every account: who they are, their level, login state, and row actions. */
export function UsersList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const toRoute = useLevelRoute();
  const edit = useOp(store, "updateUser");
  const remove = useOp(store, "deleteUser");
  const restore = useOp(store, "restoreUser");
  const setPassword = useMaybeOp(store, "setUserPassword");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<UserRow> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("users.list.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<UserRow>[]>(
    () => [
      {
        id: "name",
        header: t("common.fields.name"),
        cell: ({ row }) => {
          const name =
            [row.original.firstName, row.original.lastName]
              .filter(Boolean)
              .join(" ") || t("common.status.dash");
          return (
            <Link
              to={toRoute(APP_ROUTES.USER_DETAIL).replace(":id", row.original.id)}
              className="font-medium hover:underline"
            >
              {name}
            </Link>
          );
        },
      },
      {
        accessorKey: "email",
        header: t("common.fields.email"),
        meta: { className: "text-muted-foreground" },
      },
      {
        id: "level",
        header: t("users.list.level"),
        cell: ({ row }) => {
          const key = LEVEL_KEYS[row.original.level];
          return (
            <Badge variant="outline">
              {key ? t(key) : String(row.original.level)}
            </Badge>
          );
        },
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) =>
          row.original.isActive ? (
            <Badge variant="secondary">{t("users.list.active")}</Badge>
          ) : (
            <Badge variant="destructive">{t("users.list.inactive")}</Badge>
          ),
      },
      {
        id: "createdAt",
        header: t("common.fields.createdAt"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.createdAt
            ? formatDate(row.original.createdAt)
            : t("common.status.dash"),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          showDeleted ? (
            <RestoreRowButton op={restore} id={row.original.id} />
          ) : (
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" asChild>
                <Link
                  to={toRoute(APP_ROUTES.USER_DETAIL).replace(
                    ":id",
                    row.original.id,
                  )}
                >
                  <Eye className="size-3.5" />
                  {t("common.actions.view")}
                </Link>
              </Button>
              {edit.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => edit.open({ user: row.original })}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              {setPassword?.kind === "mutation" && setPassword.allowed ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title={t("users.list.setPassword")}
                  aria-label={t("users.list.setPassword")}
                  onClick={() => setPassword.open({ userId: row.original.id })}
                >
                  <KeyRound className="size-4" />
                </Button>
              ) : null}
              {/* The platform owner can never be deleted. */}
              {row.original.level !== EUserLevels.PLATFORM_OWNER ? (
                <DeleteRowButton op={remove} id={row.original.id} iconOnly />
              ) : null}
            </div>
          ),
      },
    ],
    [t, toRoute, formatDate, edit, remove, restore, setPassword, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={userListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "level", "isActive", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("users.list.searchPlaceholder"),
          },
          level: {
            label: t("users.list.level"),
            options: Object.entries(LEVEL_KEYS).map(([level, key]) => ({
              value: level,
              label: t(key),
            })),
          },
          isActive: { label: t("users.list.activeOnly") },
          createdAt: { label: t("common.fields.createdAt") },
        }}
      />
      <ListStats store={store} name="listUsers" />

      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("users.list.empty")}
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
