import {
  EContactStatus,
  contactListQuerySchema,
  type IContact,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { ListFilters } from "~/components/form-ui";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  RestoreRowButton,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { useOp, type QueryOpComponentProps } from "~/ops";

const STATUS_KEYS: Record<EContactStatus, TranslationKey> = {
  [EContactStatus.NEW]: "contacts.status.new",
  [EContactStatus.CONTACTED]: "contacts.status.contacted",
  [EContactStatus.CLOSED]: "contacts.status.closed",
};

const STATUS_VARIANT = {
  [EContactStatus.NEW]: "default",
  [EContactStatus.CONTACTED]: "secondary",
  [EContactStatus.CLOSED]: "outline",
} as const;

/** The step after each status, and the label of the button that takes it. */
const NEXT: Partial<
  Record<EContactStatus, { status: EContactStatus; label: TranslationKey }>
> = {
  [EContactStatus.NEW]: {
    status: EContactStatus.CONTACTED,
    label: "contacts.markContacted",
  },
  [EContactStatus.CONTACTED]: {
    status: EContactStatus.CLOSED,
    label: "contacts.markClosed",
  },
};

export function ContactList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const updateStatus = useOp(store, "updateContactStatus");
  const remove = useOp(store, "deleteContact");
  const restore = useOp(store, "restoreContact");
  const showDeleted = params.deleted === true;

  const page = data as IPaginatedResponse<IContact> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("contacts.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IContact>[]>(
    () => [
      {
        id: "name",
        header: t("contacts.fields.name"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="font-medium">
              {`${row.original.firstName} ${row.original.lastName}`.trim()}
            </div>
            <div className="text-muted-foreground text-xs">
              {row.original.businessName || t("common.status.dash")}
            </div>
          </div>
        ),
      },
      {
        id: "reach",
        header: t("contacts.fields.contact"),
        cell: ({ row }) => (
          <div className="flex flex-col text-sm">
            <a className="hover:underline" href={`mailto:${row.original.email}`}>
              {row.original.email}
            </a>
            {row.original.phone ? (
              <a
                className="text-muted-foreground hover:underline"
                href={`tel:${row.original.phone}`}
              >
                {row.original.phone}
              </a>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: "plan",
        header: t("contacts.fields.plan"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.plan || t("common.status.dash"),
      },
      {
        id: "message",
        header: t("contacts.fields.message"),
        meta: { className: "text-muted-foreground max-w-80" },
        cell: ({ row }) => (
          <p className="line-clamp-3 whitespace-pre-line" title={row.original.message}>
            {row.original.message || t("common.status.dash")}
          </p>
        ),
      },
      {
        id: "status",
        header: t("contacts.fields.status"),
        cell: ({ row }) => (
          <Badge variant={STATUS_VARIANT[row.original.status]}>
            {t(STATUS_KEYS[row.original.status])}
          </Badge>
        ),
      },
      {
        id: "createdAt",
        header: t("contacts.fields.receivedAt"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          if (showDeleted) {
            return <RestoreRowButton op={restore} id={row.original.id} />;
          }
          const next = NEXT[row.original.status];
          return (
            <div className="flex justify-end gap-2">
              {next && updateStatus.kind === "mutation" && updateStatus.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={updateStatus.isPending}
                  onClick={() =>
                    void updateStatus
                      .run({ id: row.original.id, status: next.status })
                      .catch(() => {})
                  }
                >
                  {t(next.label)}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={row.original.id} />
            </div>
          );
        },
      },
    ],
    [t, formatDate, updateStatus, remove, restore, showDeleted],
  );

  return (
    <>
      <ListFilters
        schema={contactListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "status", "createdAt"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("contacts.searchPlaceholder"),
          },
          status: {
            label: t("contacts.fields.status"),
            options: (Object.keys(STATUS_KEYS) as EContactStatus[]).map(
              (status) => ({ label: t(STATUS_KEYS[status]), value: status }),
            ),
          },
          createdAt: { label: t("contacts.fields.receivedAt") },
        }}
      />
      <ListStats store={store} name="listContacts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("contacts.empty")}
      />
      {page ? (
        <ListPagination
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({ ...params, page: Math.max(1, Number(params.page ?? 1) - 1) })
          }
          onNext={() => setParams({ ...params, page: Number(params.page ?? 1) + 1 })}
        />
      ) : null}
    </>
  );
}
