import { Ban, CircleCheck, Eye, Pencil, Split, Undo2 } from "lucide-react";
import {
  EClientReceiptStatus,
  EPaymentMethod,
  clientReceiptListQuerySchema,
  type IClientReceipt,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useEffect, useMemo } from "react";
import {
  DataTable,
  DeleteRowButton,
  ListPagination,
  ListStats,
  Money,
  type TableColumnDef,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import {
  clientName,
  useClientOptions,
} from "~/features/sales-documents/hooks/use-client-options";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { ClientReceiptStatusBadge } from "../view/client-receipt-status-badge";

export function ClientReceiptList({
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
  const clients = useClientOptions(store);
  const viewOp = useOp(store, "getClientReceipt");
  const editOp = useOp(store, "updateClientReceipt");
  const postOp = useOp(store, "postClientReceipt");
  const allocateOp = useOp(store, "allocateClientReceipt");
  const cancelOp = useOp(store, "cancelClientReceipt");
  const refundOp = useOp(store, "refundClientReceipt");
  const remove = useOp(store, "deleteClientReceipt");

  // The client filter's choices.
  useEffect(() => {
    clients.search("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page = data as IPaginatedResponse<IClientReceipt> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clientReceipts.loadFailed")
        : null;

  const columns = useMemo<TableColumnDef<IClientReceipt>[]>(
    () => [
      {
        accessorKey: "documentNo",
        header: t("clientReceipts.fields.documentNo"),
        meta: { className: "font-medium" },
      },
      {
        id: "receiptDate",
        header: t("clientReceipts.fields.receiptDate"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => formatDate(row.original.receiptDate),
      },
      {
        id: "client",
        header: t("clientReceipts.fields.client"),
        cell: ({ row }) =>
          row.original.company
            ? clientName(row.original.company)
            : t("common.status.dash"),
      },
      {
        id: "method",
        header: t("clientReceipts.fields.method"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate">
              {t(`billings.paymentMethods.${row.original.method}`)}
            </p>
            {row.original.chequeNo || row.original.reference ? (
              <p className="truncate text-xs">
                {row.original.chequeNo ?? row.original.reference}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "amount",
        header: t("clientReceipts.fields.amount"),
        meta: { align: "right", className: "tabular-nums" },
        cell: ({ row }) => (
          <Money value={row.original.amount} currency={row.original.currency} />
        ),
      },
      {
        id: "advance",
        header: t("clientReceipts.allocations.advance"),
        meta: { align: "right", className: "tabular-nums text-muted-foreground" },
        cell: ({ row }) =>
          row.original.unallocatedAmount > 0 ? (
            <Money
              value={row.original.unallocatedAmount}
              currency={row.original.currency}
            />
          ) : (
            t("common.status.dash")
          ),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        cell: ({ row }) => (
          <ClientReceiptStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const doc = row.original;
          const isDraft = doc.status === EClientReceiptStatus.DRAFT;
          const isPosted = doc.status === EClientReceiptStatus.POSTED;
          return (
            <div className="flex justify-end gap-2">
              {viewOp.allowed && viewOp.kind === "query" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => viewOp.open(doc, { id: doc.id })}
                >
                  <Eye className="size-3.5" />
                  {t("common.actions.view")}
                </Button>
              ) : null}
              {/* A draft is edited, posted or deleted; a posted one only cancelled. */}
              {isDraft && editOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => editOp.open(doc)}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              {isDraft && postOp.allowed && postOp.kind === "mutation" ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={postOp.isPending}
                  onClick={() => void postOp.run({ id: doc.id }).catch(() => {})}
                >
                  <CircleCheck className="size-3.5" />
                  {t("clientReceipts.post.action")}
                </Button>
              ) : null}
              {/* An advance can be set against invoices raised later. */}
              {isPosted && doc.unallocatedAmount > 0 && allocateOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => allocateOp.open(doc)}
                >
                  <Split className="size-3.5" />
                  {t("clientReceipts.allocate.action")}
                </Button>
              ) : null}
              {/* What is left of the advance can be paid back instead. */}
              {isPosted && doc.unallocatedAmount > 0 && refundOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => refundOp.open(doc)}
                >
                  <Undo2 className="size-3.5" />
                  {t("clientReceipts.refund.action")}
                </Button>
              ) : null}
              {/* Money already paid back cannot be reversed with the receipt. */}
              {isPosted && !(doc.refundedAmount > 0) && cancelOp.allowed ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => cancelOp.open(doc)}
                >
                  <Ban className="size-3.5" />
                  {t("clientReceipts.cancel.action")}
                </Button>
              ) : null}
              {isDraft ? <DeleteRowButton op={remove} id={doc.id} /> : null}
            </div>
          );
        },
      },
    ],
    [t, formatDate, viewOp, editOp, postOp, allocateOp, cancelOp, refundOp, remove],
  );

  return (
    <>
      <ListFilters
        schema={clientReceiptListQuerySchema}
        params={params}
        setParams={setParams}
        names={["search", "companyId", "method", "status", "receiptDate"]}
        fieldConfig={{
          search: {
            label: t("common.actions.search"),
            placeholder: t("clientReceipts.searchPlaceholder"),
          },
          companyId: {
            label: t("clientReceipts.fields.client"),
            options: clients.options,
            onSearch: clients.search,
          },
          method: {
            label: t("clientReceipts.fields.method"),
            options: Object.values(EPaymentMethod).map((value) => ({
              value,
              label: t(`billings.paymentMethods.${value}`),
            })),
          },
          status: {
            label: t("common.fields.status"),
            options: Object.values(EClientReceiptStatus).map((value) => ({
              value,
              label: t(`clientReceipts.statuses.${value}`),
            })),
          },
          receiptDate: { label: t("clientReceipts.fields.receiptDate") },
        }}
      />
      <ListStats store={store} name="listClientReceipts" />
      <DataTable
        columns={columns}
        items={rows}
        isPending={isPending}
        error={errorMessage}
        emptyText={t("clientReceipts.empty")}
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
