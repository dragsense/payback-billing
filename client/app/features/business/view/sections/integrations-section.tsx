import type { IBusinessIntegration } from "@payback-billing/contracts";
import { useMemo } from "react";
import { Pencil } from "lucide-react";
import {
  DataTable,
  DeleteRowButton,
  RestoreRowButton,
  TrashToggle,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";

/**
 * The business's integrations — ops picked from business-integration into
 * the detail store; "Show deleted" flips the list op's `deleted` param.
 */
export function IntegrationsSection({
  integrations,
  listOp,
  edit,
  remove,
  restore,
}: {
  integrations: IBusinessIntegration[];
  listOp: OpView;
  edit: OpView;
  remove: OpView;
  restore: OpView;
}) {
  const { t } = useI18n();
  const params = listOp.kind === "query" ? listOp.params : {};
  const showDeleted = params.deleted === true;

  const columns = useMemo<TableColumnDef<IBusinessIntegration>[]>(
    () => [
      {
        accessorKey: "type",
        header: t("common.fields.type"),
        meta: { className: "font-medium" },
      },
      {
        accessorKey: "companyName",
        header: t("businesses.integrate.fields.companyName"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.companyName ?? t("common.status.dash"),
      },
      {
        accessorKey: "ntn",
        header: t("businesses.integrate.fields.ntn"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.ntn ?? t("common.status.dash"),
      },
      {
        id: "status",
        header: t("common.fields.status"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.isEnabled
            ? t("common.status.enabled")
            : t("common.status.disabled"),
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
              {edit.kind === "mutation" && edit.allowed ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => edit.open(row.original)}
                >
                  <Pencil className="size-3.5" />
                  {t("common.actions.edit")}
                </Button>
              ) : null}
              <DeleteRowButton op={remove} id={row.original.id} />
            </div>
          ),
      },
    ],
    [t, showDeleted, edit, remove, restore],
  );

  return (
    <section id="integrations" className="scroll-mt-20 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {t("businesses.detail.integrations")}
        </h2>
        {listOp.kind === "query" ? (
          <TrashToggle params={params} setParams={listOp.setParams} />
        ) : null}
      </div>
      <DataTable
        columns={columns}
        items={integrations}
        emptyText={t("businesses.detail.noIntegrations")}
      />
    </section>
  );
}
