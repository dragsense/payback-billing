import {
  EIntegrationEnvironment,
  type IBusinessIntegration,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import {
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  PowerOff,
} from "lucide-react";
import {
  DataTable,
  DetailBoolean,
  type TableColumnDef,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { useI18n } from "~/hooks";
import { useMaybeOp, useOp, type OpsStore } from "~/ops";

/**
 * The business's integrations: the rows, an edit for each one's company
 * profile, and — where the host offers `createBusinessIntegration` — adding
 * one. The plan still gates *which* providers may be attached (the modal reads
 * the active subscription), and the server keeps rows enabled or disabled in
 * step with it (`syncWithPlan`).
 */
export function IntegrationsSection({
  store,
  businessId,
  isPlatform = false,
  title,
  emptyText,
}: {
  store: OpsStore;
  /** Required for the add button — the create payload is `{ businessId }`. */
  businessId?: string;
  /** The platform business — every provider, no plan to check. */
  isPlatform?: boolean;
  title: string;
  /** Host-provided copy — the panel is shared across detail pages. */
  emptyText: string;
}) {
  const { t } = useI18n();
  const listOp = useOp(store, "listBusinessIntegrationsForBusiness");
  const edit = useOp(store, "updateBusinessIntegration");
  // Tokens are set apart from the form, one account at a time.
  const setToken = useMaybeOp(store, "setBusinessIntegrationToken");
  // Optional: a host that only lists (a client page) never picks it.
  const create = useMaybeOp(store, "createBusinessIntegration");
  // On / off is the platform owner's alone, so these are `allowed` only for
  // them — and absent on hosts that do not pick them.
  const enable = useMaybeOp(store, "enableBusinessIntegration");
  const disable = useMaybeOp(store, "disableBusinessIntegration");
  const canCreate =
    Boolean(businessId) && create?.kind === "mutation" && create.allowed;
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
        accessorKey: "currency",
        header: t("businesses.integrate.currency"),
        meta: { className: "text-muted-foreground" },
      },
      {
        accessorKey: "companyName",
        header: t("businesses.integrate.fields.companyName"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) =>
          row.original.company?.companyName ?? t("common.status.dash"),
      },
      {
        accessorKey: "ntn",
        header: t("businesses.integrate.fields.ntn"),
        meta: { className: "text-muted-foreground" },
        cell: ({ row }) => row.original.company?.ntn ?? t("common.status.dash"),
      },
      {
        id: "tokens",
        header: t("businesses.integrate.tokens.column"),
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            <Badge variant={row.original.hasToken ? "success" : "outline"}>
              {t("businesses.integrate.tokens.productionShort")}
            </Badge>
            <Badge variant={row.original.hasTestToken ? "success" : "outline"}>
              {t("businesses.integrate.tokens.sandboxShort")}
            </Badge>
          </div>
        ),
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
        cell: ({ row }) => {
          const toggle = row.original.isEnabled ? disable : enable;
          const canToggle = toggle?.kind === "mutation" && toggle.allowed;
          const canSetToken =
            setToken?.kind === "mutation" && setToken.allowed;
          const canEdit = edit.kind === "mutation" && edit.allowed;
          if (!canToggle && !canSetToken && !canEdit) return null;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title={t("common.actions.more")}
                  aria-label={t("common.actions.more")}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {canEdit ? (
                  <DropdownMenuItem onSelect={() => edit.open(row.original)}>
                    <Pencil className="size-4" />
                    {t("common.actions.edit")}
                  </DropdownMenuItem>
                ) : null}
                {canSetToken
                  ? [
                      EIntegrationEnvironment.PRODUCTION,
                      EIntegrationEnvironment.SANDBOX,
                    ].map((environment) => (
                      <DropdownMenuItem
                        key={environment}
                        onSelect={() =>
                          setToken.open({ ...row.original, environment })
                        }
                      >
                        <KeyRound className="size-4" />
                        {t(
                          environment === EIntegrationEnvironment.SANDBOX
                            ? "businesses.integrate.tokens.sandbox"
                            : "businesses.integrate.tokens.production",
                        )}
                      </DropdownMenuItem>
                    ))
                  : null}
                {canToggle ? (
                  <>
                    {canEdit || canSetToken ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem
                      disabled={toggle.isPending}
                      className={
                        row.original.isEnabled ? "text-destructive" : undefined
                      }
                      onSelect={() =>
                        void toggle.run({ id: row.original.id }).catch(() => {})
                      }
                    >
                      {row.original.isEnabled ? (
                        <PowerOff className="size-4" />
                      ) : (
                        <Power className="size-4" />
                      )}
                      {t(
                        row.original.isEnabled
                          ? "businesses.integrate.disable"
                          : "businesses.integrate.enable",
                      )}
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [t, edit, setToken, enable, disable],
  );

  return (
    <section id="integrations" className="scroll-mt-20 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {title}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("businesses.detail.integrationsManaged")}
          </p>
        </div>
        {canCreate ? (
          <Button
            type="button"
            size="sm"
            onClick={() => create?.open({ businessId, isPlatform })}
          >
            <Plus className="size-3.5" />
            {t("businesses.integrate.add")}
          </Button>
        ) : null}
      </div>
      <DataTable
        columns={columns}
        items={integrations}
        emptyText={emptyText}
      />
    </section>
  );
}
