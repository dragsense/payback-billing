import { BookOpenText, Pencil } from "lucide-react";
import {
  ECashAccountType,
  cashAccountListQuerySchema,
  type ICashAccount,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  Money,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

/** Three months back, `YYYY-MM-DD` — where an account's book opens from. */
const quarterAgo = () => {
  const date = new Date();
  date.setMonth(date.getMonth() - 3);
  return date.toISOString().slice(0, 10);
};

/** The accounts, each with what is in it now. A row opens the account's book. */
export function CashAccountList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const bookOp = useOp(store, "getCashBook");
  const editOp = useOp(store, "updateCashAccount");
  const remove = useOp(store, "deleteCashAccount");

  const page = data as IPaginatedResponse<ICashAccount> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("cashAccounts.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<ICashAccount>[]>(
    () => [
      {
        id: "name",
        header: t("cashAccounts.fields.name"),
        meta: { className: "font-medium" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">{row.original.name}</p>
            {row.original.bankName || row.original.accountNo ? (
              <p className="truncate text-xs font-normal text-muted-foreground">
                {[row.original.bankName, row.original.accountNo]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "type",
        header: t("cashAccounts.fields.type"),
        cell: ({ row }) => (
          <span className="inline-flex flex-wrap items-center gap-1">
            <Badge variant="outline">
              {t(`cashAccounts.types.${row.original.type}`)}
            </Badge>
            {row.original.isActive ? null : (
              <Badge variant="secondary">{t("cashAccounts.notInUse")}</Badge>
            )}
          </span>
        ),
      },
      {
        id: "balance",
        header: t("cashAccounts.fields.balance"),
        meta: { align: "right", className: "tabular-nums font-medium" },
        cell: ({ row }) => (
          <Money
            value={row.original.balance ?? row.original.openingBalance}
            currency={row.original.currency}
          />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const account = row.original;
          return (
            <div className="flex justify-end gap-2">
              {bookOp.allowed && bookOp.kind === "query" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    bookOp.open(account, {
                      id: account.id,
                      // The last three months to begin with: what came before
                      // is in the opening balance, and the dates can be widened.
                      from: quarterAgo(),
                      to: "",
                    })
                  }
                >
                  <BookOpenText className="size-3.5" />
                  {t("cashAccounts.book.action")}
                </Button>
              ) : null}
              {editOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => editOp.open(account)}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={account.id} />
            </div>
          );
        },
      },
    ],
    [t, bookOp, editOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={cashAccountListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "type"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("cashAccounts.searchPlaceholder"),
          },
          type: {
            label: t("cashAccounts.fields.type"),
            options: Object.values(ECashAccountType).map((value) => ({
              value,
              label: t(`cashAccounts.types.${value}`),
            })),
          },
        }}
      />
      <ListStats store={store} name="listCashAccounts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("cashAccounts.empty")}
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
