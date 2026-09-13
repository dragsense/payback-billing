import type {
  IBusinessIntegration,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { Pencil } from "lucide-react";
import {
  DataTable,
  DetailBoolean,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/**
 * The business's integrations. Rows are created, enabled and disabled by the
 * business's subscription plan (see `syncWithPlan` on the server), so the
 * panel only lists them and edits each one's company profile.
 */
export function IntegrationsSection({
  store,
  title,
  emptyText,
}: {
  store: OpsStore;
  title: string;
  /** Host-provided copy — the panel is shared across detail pages. */
  emptyText: string;
}) {
  const { t } = useI18n();
  const listOp = useOp(store, "listBusinessIntegrationsForBusiness");
  const edit = useOp(store, "updateBusinessIntegration");
  const integrations =
    listOp.kind === "query"
      ? ((listOp.data as IPaginatedResponse<IBusinessIntegration> | undefined)
          ?.data ?? [])
      : [];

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
        cell: ({ row }) => (
          <DetailBoolean
            value={Boolean(row.original.isEnabled)}
            trueLabel={t("common.status.enabled")}
            falseLabel={t("common.status.disabled")}
          />
        ),
      },
      {
        id: "actions",
        header: t("common.fields.actions"),
        meta: { align: "right" },
        cell: ({ row }) =>
          edit.kind === "mutation" && edit.allowed ? (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => edit.open(row.original)}
              >
                <Pencil className="size-3.5" />
                {t("common.actions.edit")}
              </Button>
            </div>
          ) : null,
      },
    ],
    [t, edit],
  );

  return (
    <section id="integrations" className="scroll-mt-20 space-y-2">
      <div className="space-y-0.5">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t("businesses.detail.integrationsManaged")}
        </p>
      </div>
      <DataTable
        columns={columns}
        items={integrations}
        emptyText={emptyText}
      />
    </section>
  );
}
